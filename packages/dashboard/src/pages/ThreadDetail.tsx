import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type SummaryMode, type Turn, type Thread } from "../api";
import { ToolBadge, ModeBadge } from "../components/Badge";

export default function ThreadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [thread, setThread] = useState<Thread | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [summary, setSummary] = useState("");
  const [mode, setMode] = useState<SummaryMode>("medium");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expandedTurns, setExpandedTurns] = useState(false);

  const load = async () => {
    if (!id) return;
    const data = await api.getThread(id);
    setThread(data.thread);
    setTurns(data.turns);
    setSummary(data.summary?.body ?? "");
    setMode(data.thread.mode as SummaryMode);
  };

  useEffect(() => {
    load().catch(console.error);
  }, [id]);

  const summarize = async () => {
    if (!id) return;
    setBusy(true);
    try {
      const r = await api.summarize(id);
      setSummary(r.body);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const copyHandoff = async () => {
    if (!id) return;
    const { handoff } = await api.handoff(id, mode);
    await navigator.clipboard.writeText(handoff);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const changeMode = async (m: SummaryMode) => {
    if (!id) return;
    await api.setMode(id, m);
    setMode(m);
  };

  const archive = async () => {
    if (!id || !confirm("Archive this thread?")) return;
    await api.archive(id);
    window.location.href = "/";
  };

  if (!thread) {
    return <p className="text-[var(--color-text-muted)]">Loading…</p>;
  }

  return (
    <div className="space-y-6">
      <Link
        to="/"
        className="text-sm text-[var(--color-text-muted)] hover:text-indigo-300"
      >
        ← Back to threads
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold">{thread.title}</h2>
          <p className="text-xs font-mono text-[var(--color-text-muted)] mt-1">
            {thread.project_path}
          </p>
          <div className="flex gap-2 mt-3">
            <ToolBadge tool={thread.tool} />
            <ModeBadge mode={mode} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["concise", "medium", "detailed"] as SummaryMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => changeMode(m)}
              className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                mode === m
                  ? "border-indigo-500 bg-indigo-500/15 text-indigo-300"
                  : "border-[var(--color-border)] hover:bg-white/5"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={summarize}
          disabled={busy}
          className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-medium disabled:opacity-50"
        >
          {busy ? "Summarizing…" : "Summarize now"}
        </button>
        <button
          type="button"
          onClick={copyHandoff}
          className="px-4 py-2 rounded-lg border border-[var(--color-border)] text-sm hover:bg-white/5"
        >
          {copied ? "Copied!" : "Copy handoff"}
        </button>
        <button
          type="button"
          onClick={archive}
          className="px-4 py-2 rounded-lg border border-red-500/30 text-red-300 text-sm hover:bg-red-500/10"
        >
          Archive
        </button>
      </div>

      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--color-border)] flex justify-between items-center">
          <h3 className="font-medium text-sm">Rolling summary</h3>
          <span className="text-xs text-[var(--color-text-muted)]">
            {summary.length} chars
          </span>
        </div>
        <pre className="p-5 text-sm whitespace-pre-wrap font-mono text-[var(--color-text-muted)] max-h-80 overflow-auto">
          {summary || "(No summary — click Summarize now)"}
        </pre>
      </section>

      <section>
        <button
          type="button"
          onClick={() => setExpandedTurns(!expandedTurns)}
          className="text-sm text-indigo-300 hover:text-indigo-200 mb-3"
        >
          {expandedTurns ? "Hide" : "Show"} timeline ({turns.length} turns)
        </button>
        {expandedTurns && (
          <ul className="space-y-3">
            {turns.map((t) => (
              <li
                key={t.id}
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-4"
              >
                <div className="flex justify-between text-xs text-[var(--color-text-muted)] mb-2">
                  <span className="uppercase font-medium">{t.role}</span>
                  <span>{new Date(t.created_at).toLocaleString()}</span>
                </div>
                <p className="text-sm whitespace-pre-wrap line-clamp-6">
                  {t.content}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
