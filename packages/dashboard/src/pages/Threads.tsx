import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, type Thread } from "../api";
import { ToolBadge, ModeBadge } from "../components/Badge";

export default function ThreadsPage() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [enabled, setEnabled] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [importOpen, setImportOpen] = useState(false);
  const [transcript, setTranscript] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.listThreads(search || undefined);
      setThreads(data.threads);
      setEnabled(data.enabled);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search]);

  const handleImport = async () => {
    if (!transcript.trim()) return;
    await api.importTranscript(transcript);
    setTranscript("");
    setImportOpen(false);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold">Threads</h2>
          <p className="text-[var(--color-text-muted)] text-sm mt-1">
            {enabled ? "Capture is on" : "Capture is off — enable in Settings"}
          </p>
        </div>
        <div className="flex gap-2">
          <input
            type="search"
            placeholder="Filter by project…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-4 py-2 rounded-lg bg-[var(--color-surface-elevated)] border border-[var(--color-border)] text-sm w-48 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          />
          <button
            type="button"
            onClick={() => setImportOpen(!importOpen)}
            className="px-4 py-2 rounded-lg border border-[var(--color-border)] text-sm hover:bg-white/5 transition-colors"
          >
            Import transcript
          </button>
        </div>
      </div>

      {importOpen && (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-4 space-y-3">
          <p className="text-sm text-[var(--color-text-muted)]">
            Paste a chat export (lines starting with User: / Assistant:)
          </p>
          <textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            rows={6}
            className="w-full rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] p-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          />
          <button
            type="button"
            onClick={handleImport}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-medium transition-colors"
          >
            Import & save
          </button>
        </div>
      )}

      {loading ? (
        <p className="text-[var(--color-text-muted)]">Loading…</p>
      ) : threads.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--color-border)] p-12 text-center">
          <p className="text-[var(--color-text-muted)]">
            No threads yet. Enable Continuum and build in Cursor, or import a
            transcript.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {threads.map((t) => (
            <li key={t.id}>
              <Link
                to={`/thread/${t.id}`}
                className="block rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-5 hover:border-indigo-500/40 hover:shadow-lg hover:shadow-indigo-500/5 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium truncate">{t.title}</h3>
                    <p className="text-xs text-[var(--color-text-muted)] mt-1 truncate font-mono">
                      {t.project_path}
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <ToolBadge tool={t.tool} />
                    <ModeBadge mode={t.mode} />
                  </div>
                </div>
                {t.summaryPreview && (
                  <p className="text-sm text-[var(--color-text-muted)] mt-3 line-clamp-2">
                    {t.summaryPreview}
                  </p>
                )}
                <p className="text-xs text-[var(--color-text-muted)] mt-3">
                  {t.turnCount ?? 0} turns ·{" "}
                  {new Date(t.updated_at).toLocaleString()}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
