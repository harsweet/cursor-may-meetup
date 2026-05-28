const toolColors: Record<string, string> = {
  cursor: "bg-sky-500/20 text-sky-300 border-sky-500/30",
  claude: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  codex: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  mcp: "bg-violet-500/20 text-violet-300 border-violet-500/30",
  dashboard: "bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/30",
};

export function ToolBadge({ tool }: { tool: string }) {
  const key = tool.toLowerCase();
  const cls = toolColors[key] ?? "bg-zinc-500/20 text-zinc-300 border-zinc-500/30";
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full border ${cls}`}>
      {tool}
    </span>
  );
}

export function ModeBadge({ mode }: { mode: string }) {
  return (
    <span className="text-xs px-2 py-0.5 rounded-full border border-[var(--color-border)] text-[var(--color-text-muted)]">
      {mode}
    </span>
  );
}
