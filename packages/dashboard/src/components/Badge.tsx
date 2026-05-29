const toolStyles: Record<string, { bg: string; dot: string }> = {
  cursor: { bg: "bg-sky-500/15 text-sky-300 border-sky-500/25", dot: "bg-sky-400" },
  claude: { bg: "bg-amber-500/15 text-amber-300 border-amber-500/25", dot: "bg-amber-400" },
  codex: { bg: "bg-emerald-500/15 text-emerald-300 border-emerald-500/25", dot: "bg-emerald-400" },
  mcp: { bg: "bg-violet-500/15 text-violet-300 border-violet-500/25", dot: "bg-violet-400" },
  dashboard: { bg: "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/25", dot: "bg-fuchsia-400" },
};

const modeStyles: Record<string, string> = {
  concise: "text-[var(--color-text-muted)]",
  medium: "text-[var(--color-accent-bright)]",
  detailed: "text-[var(--color-warning)]",
};

export function ToolBadge({ tool }: { tool: string }) {
  const key = tool.toLowerCase();
  const style = toolStyles[key] ?? {
    bg: "bg-zinc-500/15 text-zinc-300 border-zinc-500/25",
    dot: "bg-zinc-400",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md border ${style.bg}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
      {tool}
    </span>
  );
}

export function ModeBadge({ mode }: { mode: string }) {
  const color = modeStyles[mode] ?? "text-[var(--color-text-muted)]";

  return (
    <span
      className={`text-[11px] font-medium px-2 py-0.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] ${color}`}
    >
      {mode}
    </span>
  );
}

export function RoleBadge({ role }: { role: string }) {
  const isUser = role.toLowerCase() === "user";
  return (
    <span
      className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded ${
        isUser
          ? "bg-[var(--color-accent)]/15 text-[var(--color-accent-bright)]"
          : "bg-[var(--color-success-dim)] text-[var(--color-success)]"
      }`}
    >
      {role}
    </span>
  );
}
