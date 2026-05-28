import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { isEnabled, loadConfig, saveConfig } from "./config.js";
import {
  appendTurn,
  getOrCreateActiveThread,
  getThread,
  listThreads,
  getTurns,
  getSummary,
  setThreadMode,
  countTurnsSinceSummary,
  importTranscript,
  updateThreadTitle,
} from "./db.js";
import { runIncrementalSummarize } from "./summarize.js";
import { buildHandoff } from "./handoff.js";
import type { SummaryMode } from "./types.js";
import { loadConfig as loadCfg } from "./config.js";

export function createMcpServer(): Server {
  const server = new Server(
    { name: "continuum", version: "0.1.0" },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: "memory_commit",
        description:
          "Append conversation turn(s) to Continuum memory. Use finalize=true to summarize (token-efficient; not per-message).",
        inputSchema: {
          type: "object",
          properties: {
            role: { type: "string", enum: ["user", "assistant", "system"] },
            content: { type: "string" },
            threadId: { type: "string" },
            projectPath: { type: "string" },
            tool: { type: "string", description: "cursor, claude, codex" },
            title: { type: "string" },
            finalize: {
              type: "boolean",
              description: "Run incremental summarize after append",
            },
            transcript: {
              type: "string",
              description: "Paste full transcript to import multiple turns",
            },
          },
        },
      },
      {
        name: "memory_get_handoff",
        description:
          'Get mode-sized handoff for "continue build". Returns summary only, not full history.',
        inputSchema: {
          type: "object",
          properties: {
            threadId: { type: "string" },
            mode: { type: "string", enum: ["concise", "medium", "detailed"] },
            projectPath: { type: "string" },
          },
        },
      },
      {
        name: "memory_list_threads",
        description: "List stored conversation threads",
        inputSchema: {
          type: "object",
          properties: {
            limit: { type: "number" },
            project: { type: "string" },
          },
        },
      },
      {
        name: "memory_get_thread",
        description: "Get thread with turns and summary",
        inputSchema: {
          type: "object",
          properties: { threadId: { type: "string" } },
          required: ["threadId"],
        },
      },
      {
        name: "continuum_set_enabled",
        description: "Turn Continuum memory capture and handoff on or off",
        inputSchema: {
          type: "object",
          properties: { enabled: { type: "boolean" } },
          required: ["enabled"],
        },
      },
      {
        name: "memory_set_mode",
        description: "Set summarization mode: concise, medium, or detailed",
        inputSchema: {
          type: "object",
          properties: {
            mode: { type: "string", enum: ["concise", "medium", "detailed"] },
            threadId: { type: "string" },
            global: { type: "boolean" },
          },
          required: ["mode"],
        },
      },
      {
        name: "continuum_open_dashboard",
        description: "Get URL for the Continuum dashboard",
        inputSchema: { type: "object", properties: {} },
      },
    ],
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      if (!isEnabled() && name !== "continuum_set_enabled" && name !== "continuum_open_dashboard") {
        return toolResult({ status: "disabled", message: "Continuum is off. Call continuum_set_enabled(true) first." });
      }

      switch (name) {
        case "memory_commit":
          return toolResult(await handleMemoryCommit(args));
        case "memory_get_handoff":
          return toolResult(await handleGetHandoff(args));
        case "memory_list_threads":
          return toolResult(handleListThreads(args));
        case "memory_get_thread":
          return toolResult(handleGetThread(args));
        case "continuum_set_enabled":
          return toolResult(handleSetEnabled(args));
        case "memory_set_mode":
          return toolResult(handleSetMode(args));
        case "continuum_open_dashboard":
          return toolResult({
            url: `http://localhost:${loadCfg().port}`,
            hint: "Open in browser to browse all threads",
          });
        default:
          return toolError(`Unknown tool: ${name}`);
      }
    } catch (err) {
      return toolError(String(err));
    }
  });

  return server;
}

export async function startMcpStdio(): Promise<void> {
  const server = createMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

function toolResult(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  };
}

function toolError(message: string) {
  return {
    content: [{ type: "text" as const, text: message }],
    isError: true,
  };
}

const commitSchema = z.object({
  role: z.enum(["user", "assistant", "system"]).optional(),
  content: z.string().optional(),
  threadId: z.string().optional(),
  projectPath: z.string().optional(),
  tool: z.string().optional(),
  title: z.string().optional(),
  finalize: z.boolean().optional(),
  transcript: z.string().optional(),
});

async function handleMemoryCommit(raw: unknown) {
  const args = commitSchema.parse(raw ?? {});
  let thread = args.threadId
    ? getThread(args.threadId)
    : getOrCreateActiveThread(
        args.projectPath ?? process.cwd(),
        args.tool ?? "mcp",
        args.title
      );

  if (!thread) throw new Error("Thread not found");

  if (args.title) updateThreadTitle(thread.id, args.title);

  if (args.transcript) {
    importTranscript(thread.id, args.transcript);
  } else if (args.content?.trim()) {
    appendTurn(
      thread.id,
      args.role ?? "assistant",
      args.content
    );
  }

  const config = loadConfig();
  let summarized = false;
  const turnsSince = countTurnsSinceSummary(thread.id);

  if (args.finalize) {
    await runIncrementalSummarize(thread.id);
    summarized = true;
  } else if (
    config.autoSummarize === "every_n_turns" &&
    turnsSince >= config.turnsBeforeAutoSummarize
  ) {
    await runIncrementalSummarize(thread.id);
    summarized = true;
  }

  return {
    threadId: thread.id,
    turnsSinceSummary: countTurnsSinceSummary(thread.id),
    summarized,
  };
}

async function handleGetHandoff(raw: unknown) {
  const args = z
    .object({
      threadId: z.string().optional(),
      mode: z.enum(["concise", "medium", "detailed"]).optional(),
      projectPath: z.string().optional(),
    })
    .parse(raw ?? {});

  const { handoff, threadId, mode } = await buildHandoff({
    threadId: args.threadId,
    mode: args.mode,
    projectPath: args.projectPath,
  });

  return { threadId, mode, handoff };
}

function handleListThreads(raw: unknown) {
  const args = z
    .object({ limit: z.number().optional(), project: z.string().optional() })
    .parse(raw ?? {});
  const threads = listThreads({ limit: args.limit, project: args.project });
  return {
    threads: threads.map((t) => ({
      id: t.id,
      title: t.title,
      project_path: t.project_path,
      tool: t.tool,
      mode: t.mode,
      updated_at: t.updated_at,
      preview: getSummary(t.id)?.body?.slice(0, 120) ?? "",
    })),
  };
}

function handleGetThread(raw: unknown) {
  const args = z.object({ threadId: z.string() }).parse(raw ?? {});
  const thread = getThread(args.threadId);
  if (!thread) throw new Error("Thread not found");
  return {
    thread,
    turns: getTurns(thread.id),
    summary: getSummary(thread.id),
  };
}

function handleSetEnabled(raw: unknown) {
  const args = z.object({ enabled: z.boolean() }).parse(raw ?? {});
  const config = loadConfig();
  config.enabled = args.enabled;
  saveConfig(config);
  return { enabled: config.enabled };
}

function handleSetMode(raw: unknown) {
  const args = z
    .object({
      mode: z.enum(["concise", "medium", "detailed"]),
      threadId: z.string().optional(),
      global: z.boolean().optional(),
    })
    .parse(raw ?? {});

  if (args.global || !args.threadId) {
    const config = loadConfig();
    config.defaultMode = args.mode;
    saveConfig(config);
    return { defaultMode: args.mode };
  }

  setThreadMode(args.threadId, args.mode as SummaryMode);
  return { threadId: args.threadId, mode: args.mode };
}
