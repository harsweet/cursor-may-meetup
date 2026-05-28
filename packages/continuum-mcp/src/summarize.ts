import {
  getSummary,
  getTurnsSince,
  saveSummary,
  getLastTurnId,
  getTurns,
} from "./db.js";
import { MODE_LIMITS, type SummaryMode } from "./types.js";

const SUMMARY_TEMPLATE = `## Goal
(what we're building)

## Decisions
(constraints — do not re-litigate)

## Done
(completed steps)

## Next
(exactly 3 prioritized next actions)

## Files
(paths + why)

## Preserve
(snippets / API shapes)

## Blockers
(open questions)`;

export async function runIncrementalSummarize(
  threadId: string
): Promise<{ body: string; usedLlm: boolean }> {
  const existing = getSummary(threadId);
  const throughId = existing?.summarized_through_turn_id ?? null;
  const newTurns = getTurnsSince(threadId, throughId);

  if (newTurns.length === 0 && existing?.body) {
    return { body: existing.body, usedLlm: false };
  }

  const newText = newTurns
    .map((t) => `[${t.role}]\n${t.content}`)
    .join("\n\n---\n\n");

  const previousSummary = existing?.body?.trim() ?? "";

  const llmResult = await callLlmMerge(previousSummary, newText);
  const body = llmResult ?? heuristicMerge(previousSummary, newText);
  const lastId = getLastTurnId(threadId);
  saveSummary(threadId, body, lastId);

  return { body, usedLlm: llmResult !== null };
}

async function callLlmMerge(
  previous: string,
  newTurns: string
): Promise<string | null> {
  const apiKey =
    process.env.OPENAI_API_KEY ??
    process.env.ANTHROPIC_API_KEY ??
    process.env.CURSOR_API_KEY;
  if (!apiKey || newTurns.length < 20) return null;

  const prompt = `You maintain a build handoff document. Merge NEW TURNS into the EXISTING SUMMARY.
Preserve all Decisions. Drop filler. Use this structure:

${SUMMARY_TEMPLATE}

EXISTING SUMMARY:
${previous || "(empty — create fresh)"}

NEW TURNS:
${newTurns.slice(0, 24000)}

Output ONLY the updated markdown summary.`;

  try {
    if (process.env.OPENAI_API_KEY) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.CONTINUUM_OPENAI_MODEL ?? "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 2000,
        }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      return data.choices?.[0]?.message?.content?.trim() ?? null;
    }

    if (process.env.ANTHROPIC_API_KEY) {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": process.env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: process.env.CONTINUUM_ANTHROPIC_MODEL ?? "claude-3-5-haiku-latest",
          max_tokens: 2000,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        content?: { type: string; text?: string }[];
      };
      const block = data.content?.find((c) => c.type === "text");
      return block?.text?.trim() ?? null;
    }
  } catch {
    return null;
  }

  return null;
}

function heuristicMerge(previous: string, newTurns: string): string {
  const excerpt = newTurns.slice(-4000);
  const userLines = excerpt
    .split("\n")
    .filter((l) => l.toLowerCase().startsWith("[user]"))
    .slice(-3)
    .map((l) => l.replace(/^\[user\]\s*/i, "").trim())
    .filter(Boolean);

  const goal =
    userLines[0]?.slice(0, 200) ?? "(infer from conversation)";
  const next = userLines
    .slice(1)
    .concat(["Continue implementation", "Verify tests", "Update handoff"])
    .slice(0, 3)
    .map((n, i) => `${i + 1}. ${n.slice(0, 120)}`);

  const base = previous.trim()
    ? `${previous.trim()}\n\n## Recent activity\n${excerpt.slice(0, 1500)}`
    : `## Goal\n${goal}

## Decisions
(none captured yet — add via memory_commit notes)

## Done
(session in progress)

## Next
${next.map((n) => `- ${n}`).join("\n")}

## Files
(see git status in handoff)

## Preserve

## Blockers

## Recent activity
${excerpt.slice(0, 2000)}`;

  return base;
}

export function truncateToMode(
  body: string,
  mode: SummaryMode,
  threadId: string
): string {
  const limits = MODE_LIMITS[mode];

  if (mode === "detailed" && limits.includeRecentTurns > 0) {
    const recent = getTurns(threadId).slice(-limits.includeRecentTurns);
    const recentBlock = recent
      .map((t) => `**${t.role}**: ${t.content.slice(0, 800)}`)
      .join("\n\n");
    body = `${body}\n\n## Recent turns\n${recentBlock}`;
  }

  if (body.length <= limits.maxChars) return body;

  if (mode === "concise") {
    return extractConcise(body);
  }

  return body.slice(0, limits.maxChars) + "\n\n...(truncated for mode)";
}

function extractConcise(body: string): string {
  const sections = ["Goal", "Decisions", "Next"];
  const parts: string[] = [];
  for (const name of sections) {
    const re = new RegExp(`## ${name}\\s*([\\s\\S]*?)(?=## |$)`, "i");
    const m = re.exec(body);
    if (m) parts.push(`## ${name}\n${m[1].trim().slice(0, 400)}`);
  }
  if (parts.length === 0) return body.slice(0, 1600);
  return parts.join("\n\n");
}
