import { execSync } from "node:child_process";
import { getSummary, getThread, getOrCreateActiveThread } from "./db.js";
import { truncateToMode, runIncrementalSummarize } from "./summarize.js";
import type { SummaryMode } from "./types.js";
import { loadConfig } from "./config.js";

export async function buildHandoff(opts: {
  threadId?: string;
  mode?: SummaryMode;
  projectPath?: string;
}): Promise<{ handoff: string; threadId: string; mode: SummaryMode }> {
  const config = loadConfig();

  const thread = opts.threadId
    ? getThread(opts.threadId)
    : getOrCreateActiveThread(opts.projectPath ?? process.cwd(), "mcp");

  if (!thread) {
    throw new Error("Thread not found");
  }

  const mode = opts.mode ?? (thread.mode as SummaryMode) ?? config.defaultMode;

  let summary = getSummary(thread.id);
  if (!summary?.body?.trim()) {
    await runIncrementalSummarize(thread.id);
    summary = getSummary(thread.id);
  }

  let body = summary?.body ?? "(no summary yet — run memory_commit with finalize=true)";
  body = truncateToMode(body, mode, thread.id);

  const gitBlock = captureGitSnapshot();
  const handoff = `# Continuum handoff

**Thread:** ${thread.title}
**Mode:** ${mode}
**Project:** ${thread.project_path}

Treat **Decisions** as final. Start with the first **Next** item.

${body}

${gitBlock}`;

  return { handoff, threadId: thread.id, mode };
}

function captureGitSnapshot(): string {
  try {
    const branch = execSync("git branch --show-current 2>/dev/null", {
      encoding: "utf8",
      cwd: process.cwd(),
    }).trim();
    const status = execSync("git status --short 2>/dev/null", {
      encoding: "utf8",
      cwd: process.cwd(),
    }).trim();
    const log = execSync("git log -5 --oneline 2>/dev/null", {
      encoding: "utf8",
      cwd: process.cwd(),
    }).trim();
    return `## Git snapshot
- **Branch:** ${branch || "unknown"}
- **Status:**\n\`\`\`\n${status || "clean"}\n\`\`\`
- **Recent commits:**\n\`\`\`\n${log || "n/a"}\n\`\`\``;
  } catch {
    return "## Git snapshot\n(not a git repo or git unavailable)";
  }
}
