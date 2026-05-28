import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig, saveConfig, isEnabled } from "./config.js";
import {
  listThreads,
  getThread,
  getTurns,
  getSummary,
  archiveThread,
  setThreadMode,
  importTranscript,
  getOrCreateActiveThread,
  appendTurn,
} from "./db.js";
import { runIncrementalSummarize } from "./summarize.js";
import { buildHandoff } from "./handoff.js";
import type { ContinuumConfig, SummaryMode } from "./types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function startHttpServer(port: number): http.Server {
  const server = http.createServer(async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      const url = new URL(req.url ?? "/", `http://localhost:${port}`);
      await route(req, res, url);
    } catch (err) {
      json(res, 500, { error: String(err) });
    }
  });

  server.listen(port, () => {
    console.error(`[continuum] Dashboard API http://localhost:${port}`);
  });

  return server;
}

async function route(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  url: URL
): Promise<void> {
  if (url.pathname === "/" || url.pathname.startsWith("/assets")) {
    return serveDashboard(res, url.pathname);
  }

  if (url.pathname === "/api/config" && req.method === "GET") {
    return json(res, 200, loadConfig());
  }

  if (url.pathname === "/api/config" && req.method === "PUT") {
    const body = await readBody(req);
    const patch = JSON.parse(body) as Partial<ContinuumConfig>;
    const next = { ...loadConfig(), ...patch };
    saveConfig(next);
    return json(res, 200, next);
  }

  if (url.pathname === "/api/threads" && req.method === "GET") {
    const limit = Number(url.searchParams.get("limit") ?? 50);
    const project = url.searchParams.get("project") ?? undefined;
    const threads = listThreads({ limit, project });
    const enriched = threads.map((t) => ({
      ...t,
      summaryPreview: getSummary(t.id)?.body?.slice(0, 200) ?? "",
      turnCount: getTurns(t.id).length,
    }));
    return json(res, 200, { threads: enriched, enabled: isEnabled() });
  }

  const threadDetailMatch = /^\/api\/threads\/([^/]+)$/.exec(url.pathname);
  if (threadDetailMatch && req.method === "GET") {
    const thread = getThread(threadDetailMatch[1]);
    if (!thread) return json(res, 404, { error: "Not found" });
    return json(res, 200, {
      thread,
      turns: getTurns(thread.id),
      summary: getSummary(thread.id),
    });
  }

  const summarizeMatch = /^\/api\/threads\/([^/]+)\/summarize$/.exec(url.pathname);
  if (summarizeMatch && req.method === "POST") {
    const id = summarizeMatch[1];
    if (!getThread(id)) return json(res, 404, { error: "Not found" });
    const result = await runIncrementalSummarize(id);
    return json(res, 200, result);
  }

  const archiveMatch = /^\/api\/threads\/([^/]+)\/archive$/.exec(url.pathname);
  if (archiveMatch && req.method === "POST") {
    archiveThread(archiveMatch[1]);
    return json(res, 200, { ok: true });
  }

  const handoffMatch = /^\/api\/threads\/([^/]+)\/handoff$/.exec(url.pathname);
  if (handoffMatch && req.method === "GET") {
    const mode = (url.searchParams.get("mode") as SummaryMode) || undefined;
    const { handoff } = await buildHandoff({
      threadId: handoffMatch[1],
      mode,
    });
    return json(res, 200, { handoff });
  }

  const modeMatch = /^\/api\/threads\/([^/]+)\/mode$/.exec(url.pathname);
  if (modeMatch && req.method === "PUT") {
    const body = JSON.parse(await readBody(req)) as { mode: SummaryMode };
    setThreadMode(modeMatch[1], body.mode);
    return json(res, 200, { ok: true });
  }

  if (url.pathname === "/api/hooks/append" && req.method === "POST") {
    if (!isEnabled()) return json(res, 200, { status: "disabled" });
    const body = JSON.parse(await readBody(req)) as {
      role?: string;
      content?: string;
      projectPath?: string;
      tool?: string;
    };
    const thread = getOrCreateActiveThread(
      body.projectPath ?? process.cwd(),
      body.tool ?? "cursor"
    );
    if (body.content?.trim()) {
      appendTurn(
        thread.id,
        (body.role as "user" | "assistant") ?? "assistant",
        body.content
      );
    }
    return json(res, 200, { threadId: thread.id });
  }

  if (url.pathname === "/api/hooks/finalize" && req.method === "POST") {
    if (!isEnabled()) return json(res, 200, { status: "disabled" });
    const body = JSON.parse(await readBody(req)) as { projectPath?: string };
    const thread = getOrCreateActiveThread(
      body.projectPath ?? process.cwd(),
      "cursor"
    );
    const result = await runIncrementalSummarize(thread.id);
    return json(res, 200, { threadId: thread.id, ...result });
  }

  if (url.pathname === "/api/import" && req.method === "POST") {
    const body = JSON.parse(await readBody(req)) as {
      transcript: string;
      title?: string;
      projectPath?: string;
    };
    const thread = getOrCreateActiveThread(
      body.projectPath ?? process.cwd(),
      "dashboard"
    );
    if (body.title) {
      const { updateThreadTitle } = await import("./db.js");
      updateThreadTitle(thread.id, body.title);
    }
    const count = importTranscript(thread.id, body.transcript);
    return json(res, 200, { threadId: thread.id, turnsImported: count });
  }

  json(res, 404, { error: "Not found" });
}

function serveDashboard(res: http.ServerResponse, pathname: string): void {
  const dashboardDir = path.join(__dirname, "dashboard");
  let filePath =
    pathname === "/"
      ? path.join(dashboardDir, "index.html")
      : path.join(dashboardDir, pathname.replace(/^\//, ""));

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(dashboardDir, "index.html");
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(fallbackDashboardHtml());
    return;
  }

  const ext = path.extname(filePath);
  const types: Record<string, string> = {
    ".html": "text/html",
    ".js": "application/javascript",
    ".css": "text/css",
    ".svg": "image/svg+xml",
  };
  res.writeHead(200, { "Content-Type": types[ext] ?? "application/octet-stream" });
  res.end(fs.readFileSync(filePath));
}

function fallbackDashboardHtml(): string {
  return `<!DOCTYPE html><html><body style="font-family:system-ui;background:#0a0a0f;color:#e4e4e7;padding:2rem">
<h1>Continuum</h1><p>Run <code>npm run build</code> in packages/dashboard to embed the UI, or use <code>npm run dev:dashboard</code> during development.</p>
<p>API: <a href="/api/threads" style="color:#818cf8">/api/threads</a></p></body></html>`;
}

function json(res: http.ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
