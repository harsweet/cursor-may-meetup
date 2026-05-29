import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, type SummaryMode, type Turn, type Thread } from "../api";
import { ModeBadge, RoleBadge, ToolBadge } from "../components/Badge";
import {
  IconArchive,
  IconArrowLeft,
  IconCheck,
  IconCopy,
  IconSparkles,
} from "../components/icons";
import { Button } from "../components/ui/Button";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { cn } from "../lib/cn";
import { countWords, formatProjectPath, formatRelativeTime } from "../lib/format";

type Tab = "summary" | "timeline" | "handoff";

export default function ThreadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [thread, setThread] = useState<Thread | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [summary, setSummary] = useState("");
  const [handoffPreview, setHandoffPreview] = useState("");
  const [mode, setMode] = useState<SummaryMode>("medium");
  const [tab, setTab] = useState<Tab>("summary");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expandedTurn, setExpandedTurn] = useState<number | null>(null);

  const load = async () => {
    if (!id) return;
    const data = await api.getThread(id);
    setThread(data.thread);
    setTurns(data.turns);
    setSummary(data.summary?.body ?? "");
    setMode(data.thread.mode as SummaryMode);
  };

  const loadHandoff = async (m: SummaryMode) => {
    if (!id) return;
    const { handoff } = await api.handoff(id, m);
    setHandoffPreview(handoff);
  };

  useEffect(() => {
    load().catch(console.error);
  }, [id]);

  useEffect(() => {
    if (tab === "handoff" && id) {
      loadHandoff(mode).catch(console.error);
    }
  }, [tab, mode, id]);

  const summarize = async () => {
    if (!id) return;
    setBusy(true);
    try {
      const r = await api.summarize(id);
      setSummary(r.body);
      setTab("summary");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const copyHandoff = async () => {
    if (!id) return;
    const text =
      handoffPreview || (await api.handoff(id, mode)).handoff;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const changeMode = async (m: SummaryMode) => {
    if (!id) return;
    await api.setMode(id, m);
    setMode(m);
  };

  const archive = async () => {
    if (!id || !confirm("Archive this thread? It will be removed from the list."))
      return;
    await api.archive(id);
    window.location.href = "/";
  };

  if (!thread) {
    return (
      <div className="space-y-4 animate-fade-in">
        <div className="h-4 w-24 skeleton rounded" />
        <div className="h-8 w-2/3 skeleton rounded" />
        <div className="h-32 skeleton rounded-xl" />
      </div>
    );
  }

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "summary", label: "Summary" },
    { id: "timeline", label: "Timeline", count: turns.length },
    { id: "handoff", label: "Handoff" },
  ];

  return (
    <div className="animate-fade-in">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-accent-bright)] transition-colors mb-6"
      >
        <IconArrowLeft className="w-4 h-4" />
        Back to threads
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div className="min-w-0">
          <h2 className="font-display text-3xl text-[var(--color-text)] tracking-tight">
            {thread.title}
          </h2>
          <p
            className="text-xs font-mono text-[var(--color-text-faint)] mt-1.5"
            title={thread.project_path}
          >
            {formatProjectPath(thread.project_path)}
          </p>
          <div className="flex gap-2 mt-3">
            <ToolBadge tool={thread.tool} />
            <ModeBadge mode={mode} />
            <span className="text-xs text-[var(--color-text-faint)] self-center">
              Updated {formatRelativeTime(thread.updated_at)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 rounded-lg bg-[var(--color-surface-elevated)] border border-[var(--color-border)]">
          {(["concise", "medium", "detailed"] as SummaryMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => changeMode(m)}
              className={cn(
                "px-3 py-1.5 rounded-md text-xs font-medium transition-all capitalize",
                mode === m
                  ? "bg-[var(--color-accent)]/20 text-[var(--color-accent-bright)] shadow-sm"
                  : "text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-white/5"
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        <Button variant="primary" onClick={summarize} disabled={busy}>
          <IconSparkles className="w-4 h-4" />
          {busy ? "Summarizing…" : "Summarize now"}
        </Button>
        <Button variant="secondary" onClick={copyHandoff}>
          {copied ? (
            <>
              <IconCheck className="w-4 h-4 text-[var(--color-success)]" />
              Copied!
            </>
          ) : (
            <>
              <IconCopy className="w-4 h-4" />
              Copy handoff
            </>
          )}
        </Button>
        <Button variant="danger" onClick={archive}>
          <IconArchive className="w-4 h-4" />
          Archive
        </Button>
      </div>

      <div className="flex gap-1 mb-4 p-1 rounded-lg bg-[var(--color-surface-elevated)] border border-[var(--color-border)] w-fit">
        {tabs.map(({ id: tabId, label, count }) => (
          <button
            key={tabId}
            type="button"
            onClick={() => setTab(tabId)}
            className={cn(
              "px-4 py-2 rounded-md text-sm transition-all",
              tab === tabId
                ? "bg-[var(--color-surface-active)] text-[var(--color-text)] font-medium shadow-sm"
                : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            )}
          >
            {label}
            {count !== undefined && (
              <span className="ml-1.5 text-xs text-[var(--color-text-faint)]">
                {count}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === "summary" && (
        <Card className="animate-fade-in">
          <CardHeader>
            <h3 className="font-medium text-sm">Rolling summary</h3>
            <span className="text-xs text-[var(--color-text-faint)]">
              {countWords(summary)} words · {summary.length.toLocaleString()} chars
            </span>
          </CardHeader>
          <CardBody className="p-0">
            {summary ? (
              <pre className="px-5 py-4 text-sm whitespace-pre-wrap font-mono text-[var(--color-text-muted)] leading-relaxed max-h-[32rem] overflow-auto">
                {summary}
              </pre>
            ) : (
              <div className="px-5 py-12 text-center">
                <p className="text-sm text-[var(--color-text-muted)]">
                  No summary yet.
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  className="mt-4"
                  onClick={summarize}
                  disabled={busy}
                >
                  Generate summary
                </Button>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {tab === "timeline" && (
        <div className="space-y-2 animate-fade-in">
          {turns.length === 0 ? (
            <Card>
              <CardBody className="text-center py-10 text-sm text-[var(--color-text-muted)]">
                No turns captured yet.
              </CardBody>
            </Card>
          ) : (
            turns.map((t, i) => {
              const expanded = expandedTurn === t.id;
              const isLong = t.content.length > 400;
              return (
                <Card
                  key={t.id}
                  className={cn(
                    "transition-colors",
                    t.role.toLowerCase() === "user"
                      ? "border-l-2 border-l-[var(--color-accent)]/40"
                      : "border-l-2 border-l-[var(--color-success)]/30"
                  )}
                >
                  <CardBody className="py-4">
                    <div className="flex items-center justify-between gap-3 mb-2.5">
                      <RoleBadge role={t.role} />
                      <span className="text-[11px] text-[var(--color-text-faint)]">
                        {formatRelativeTime(t.created_at)}
                      </span>
                    </div>
                    <p
                      className={cn(
                        "text-sm whitespace-pre-wrap leading-relaxed text-[var(--color-text-muted)]",
                        !expanded && isLong && "line-clamp-4"
                      )}
                    >
                      {t.content}
                    </p>
                    {isLong && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedTurn(expanded ? null : t.id)
                        }
                        className="text-xs text-[var(--color-accent-bright)] hover:text-[var(--color-accent)] mt-2 transition-colors"
                      >
                        {expanded ? "Show less" : "Show more"}
                      </button>
                    )}
                    {i < turns.length - 1 && (
                      <div className="absolute left-0 hidden" />
                    )}
                  </CardBody>
                </Card>
              );
            })
          )}
        </div>
      )}

      {tab === "handoff" && (
        <Card className="animate-fade-in">
          <CardHeader>
            <div>
              <h3 className="font-medium text-sm">Handoff preview</h3>
              <p className="text-xs text-[var(--color-text-faint)] mt-0.5">
                Mode: {mode} — paste into a new session with{" "}
                <code className="font-mono text-[var(--color-accent-bright)]">
                  continue build
                </code>
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={copyHandoff}>
              {copied ? "Copied!" : "Copy"}
            </Button>
          </CardHeader>
          <CardBody className="p-0">
            <pre className="px-5 py-4 text-sm whitespace-pre-wrap font-mono text-[var(--color-text-muted)] leading-relaxed max-h-[32rem] overflow-auto">
              {handoffPreview || "Loading handoff…"}
            </pre>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
