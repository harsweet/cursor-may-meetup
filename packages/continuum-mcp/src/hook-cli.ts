import fs from "node:fs";
import { isEnabled } from "./config.js";
import { getOrCreateActiveThread, appendTurn } from "./db.js";
import { runIncrementalSummarize } from "./summarize.js";

export async function appendFromHookCli(): Promise<void> {
  if (!isEnabled()) {
    process.exit(0);
  }

  const input = fs.readFileSync(0, "utf8");
  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(input) as Record<string, unknown>;
  } catch {
    process.exit(0);
  }

  const event = String(
    payload.event ?? payload.hook_event ?? process.env.CURSOR_HOOK_EVENT ?? ""
  );
  const roots = payload.workspace_roots as string[] | undefined;
  const cwd = String(payload.cwd ?? roots?.[0] ?? process.cwd());

  if (event === "sessionEnd" || process.argv.includes("--finalize")) {
    const thread = getOrCreateActiveThread(cwd, "cursor");
    await runIncrementalSummarize(thread.id);
    process.exit(0);
  }

  const text = extractText(payload);
  if (!text.trim()) {
    process.exit(0);
  }

  const role =
    event === "afterAgentResponse" || event.includes("assistant")
      ? "assistant"
      : "user";

  const thread = getOrCreateActiveThread(cwd, "cursor");
  appendTurn(thread.id, role, text);
  process.exit(0);
}

function extractText(payload: Record<string, unknown>): string {
  if (typeof payload.text === "string") return payload.text;
  if (typeof payload.content === "string") return payload.content;
  if (typeof payload.message === "string") return payload.message;

  const response = payload.response as Record<string, unknown> | undefined;
  if (response && typeof response.text === "string") return response.text;

  const msg = payload.message as Record<string, unknown> | undefined;
  if (msg && typeof msg.content === "string") return msg.content;

  if (Array.isArray(payload.messages)) {
    const last = payload.messages[payload.messages.length - 1] as Record<
      string,
      unknown
    >;
    if (last && typeof last.content === "string") return last.content;
  }

  return "";
}
