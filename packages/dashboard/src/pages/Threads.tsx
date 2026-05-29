import { useEffect, useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { api, type Thread } from "../api";
import { ToolBadge, ModeBadge } from "../components/Badge";
import { PageHeader } from "../components/Layout";
import { IconImport, IconSearch, IconThreads } from "../components/icons";
import { Button } from "../components/ui/Button";
import { Card, CardBody } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { SearchInput, Textarea } from "../components/ui/Input";
import { ThreadListSkeleton } from "../components/ui/Skeleton";
import { formatProjectPath, formatRelativeTime } from "../lib/format";

type OutletContext = {
  enabled?: boolean;
  setEnabled?: (v: boolean) => void;
};

export default function ThreadsPage() {
  const { enabled, setEnabled } = useOutletContext<OutletContext>();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [importOpen, setImportOpen] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [importing, setImporting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.listThreads(search || undefined);
      setThreads(data.threads);
      setEnabled?.(data.enabled);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search]);

  const stats = useMemo(() => {
    const totalTurns = threads.reduce((n, t) => n + (t.turnCount ?? 0), 0);
    const withSummary = threads.filter((t) => t.summaryPreview).length;
    return { totalTurns, withSummary };
  }, [threads]);

  const handleImport = async () => {
    if (!transcript.trim()) return;
    setImporting(true);
    try {
      await api.importTranscript(transcript);
      setTranscript("");
      setImportOpen(false);
      await load();
    } finally {
      setImporting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Threads"
        description={
          enabled
            ? "Memory capture is running — sessions are saved automatically."
            : "Capture is off. Enable it in Settings to start saving sessions."
        }
        action={
          <Button
            variant={importOpen ? "primary" : "secondary"}
            onClick={() => setImportOpen(!importOpen)}
          >
            <IconImport className="w-4 h-4" />
            Import
          </Button>
        }
      />

      {!loading && threads.length > 0 && (
        <div className="grid grid-cols-3 gap-3 mb-6 animate-fade-in-delay-1">
          <StatCard label="Threads" value={threads.length} />
          <StatCard label="Total turns" value={stats.totalTurns} />
          <StatCard label="Summarized" value={stats.withSummary} />
        </div>
      )}

      <div className="mb-6 animate-fade-in-delay-1">
        <SearchInput
          type="search"
          placeholder="Filter by project path…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          icon={<IconSearch className="w-4 h-4" />}
        />
      </div>

      {importOpen && (
        <Card className="mb-6 animate-fade-in">
          <CardBody className="space-y-4">
            <div>
              <p className="text-sm font-medium">Import transcript</p>
              <p className="text-xs text-[var(--color-text-muted)] mt-1">
                Paste a chat export with lines starting with{" "}
                <code className="font-mono text-[var(--color-accent-bright)]">
                  User:
                </code>{" "}
                or{" "}
                <code className="font-mono text-[var(--color-accent-bright)]">
                  Assistant:
                </code>
              </p>
            </div>
            <Textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              rows={8}
              placeholder="User: How do I set up Continuum?&#10;Assistant: Run npm install and npm run build…"
            />
            <div className="flex gap-2">
              <Button
                variant="primary"
                onClick={handleImport}
                disabled={importing || !transcript.trim()}
              >
                {importing ? "Importing…" : "Import & save"}
              </Button>
              <Button variant="ghost" onClick={() => setImportOpen(false)}>
                Cancel
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {loading ? (
        <ThreadListSkeleton />
      ) : threads.length === 0 ? (
        <EmptyState
          icon={<IconThreads className="w-5 h-5" />}
          title="No threads yet"
          description={
            enabled
              ? "Start building in Cursor with Continuum enabled — your sessions will appear here."
              : "Enable Continuum in Settings, then build in Cursor, or import a transcript above."
          }
          action={
            !enabled ? (
              <Link to="/settings">
                <Button variant="primary">Go to Settings</Button>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <ul className="grid gap-2.5">
          {threads.map((t, i) => (
            <li
              key={t.id}
              className="animate-fade-in"
              style={{ animationDelay: `${Math.min(i * 40, 200)}ms` }}
            >
              <Link to={`/thread/${t.id}`} className="block group">
                <Card hover className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-medium text-[var(--color-text)] group-hover:text-[var(--color-accent-bright)] transition-colors truncate">
                        {t.title}
                      </h3>
                      <p
                        className="text-xs text-[var(--color-text-faint)] mt-1 truncate font-mono"
                        title={t.project_path}
                      >
                        {formatProjectPath(t.project_path)}
                      </p>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <ToolBadge tool={t.tool} />
                      <ModeBadge mode={t.mode} />
                    </div>
                  </div>

                  {t.summaryPreview && (
                    <p className="text-sm text-[var(--color-text-muted)] mt-3 line-clamp-2 leading-relaxed">
                      {t.summaryPreview}
                    </p>
                  )}

                  <div className="flex items-center gap-3 mt-4 pt-3 border-t border-[var(--color-border)]">
                    <span className="text-xs text-[var(--color-text-faint)]">
                      {t.turnCount ?? 0} turns
                    </span>
                    <span className="text-[var(--color-border-strong)]">·</span>
                    <span className="text-xs text-[var(--color-text-faint)]">
                      {formatRelativeTime(t.updated_at)}
                    </span>
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-3">
      <p className="text-[10px] uppercase tracking-wider text-[var(--color-text-faint)] font-medium">
        {label}
      </p>
      <p className="font-display text-2xl text-[var(--color-text)] mt-0.5">
        {value}
      </p>
    </div>
  );
}
