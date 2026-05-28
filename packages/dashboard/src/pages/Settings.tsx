import { useEffect, useState } from "react";
import { api, type Config, type SummaryMode } from "../api";

export default function SettingsPage() {
  const [config, setConfig] = useState<Config | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.getConfig().then(setConfig).catch(console.error);
  }, []);

  const update = async (patch: Partial<Config>) => {
    setSaving(true);
    try {
      const next = await api.updateConfig(patch);
      setConfig(next);
    } finally {
      setSaving(false);
    }
  };

  if (!config) {
    return <p className="text-[var(--color-text-muted)]">Loading…</p>;
  }

  return (
    <div className="space-y-8 max-w-lg">
      <div>
        <h2 className="text-2xl font-semibold">Settings</h2>
        <p className="text-sm text-[var(--color-text-muted)] mt-1">
          Control capture, summarization, and dashboard
        </p>
      </div>

      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium">Continuum enabled</p>
            <p className="text-xs text-[var(--color-text-muted)] mt-1">
              When off, MCP tools and hooks skip capture
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={config.enabled}
            onClick={() => update({ enabled: !config.enabled })}
            className={`relative w-12 h-7 rounded-full transition-colors ${
              config.enabled ? "bg-indigo-600" : "bg-zinc-700"
            }`}
          >
            <span
              className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                config.enabled ? "left-6" : "left-1"
              }`}
            />
          </button>
        </div>

        <div>
          <label className="text-sm font-medium">Default mode</label>
          <select
            value={config.defaultMode}
            onChange={(e) =>
              update({ defaultMode: e.target.value as SummaryMode })
            }
            className="mt-2 w-full px-4 py-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-sm"
          >
            <option value="concise">Concise (~400 tokens)</option>
            <option value="medium">Medium (~1200 tokens)</option>
            <option value="detailed">Detailed (~3000 tokens)</option>
          </select>
        </div>

        <div>
          <label className="text-sm font-medium">Auto-summarize</label>
          <select
            value={config.autoSummarize}
            onChange={(e) =>
              update({
                autoSummarize: e.target.value as Config["autoSummarize"],
              })
            }
            className="mt-2 w-full px-4 py-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-sm"
          >
            <option value="on_commit">On commit only (recommended)</option>
            <option value="every_n_turns">Every N turns</option>
          </select>
        </div>

        {config.autoSummarize === "every_n_turns" && (
          <div>
            <label className="text-sm font-medium">Turns before summarize</label>
            <input
              type="number"
              min={3}
              max={50}
              value={config.turnsBeforeAutoSummarize}
              onChange={(e) =>
                update({
                  turnsBeforeAutoSummarize: Number(e.target.value),
                })
              }
              className="mt-2 w-full px-4 py-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-sm"
            />
          </div>
        )}

        <div className="pt-4 border-t border-[var(--color-border)]">
          <p className="text-sm font-medium">Dashboard</p>
          <a
            href={`http://localhost:${config.port}`}
            target="_blank"
            rel="noreferrer"
            className="inline-block mt-2 text-indigo-300 hover:text-indigo-200 text-sm"
          >
            Open http://localhost:{config.port} ↗
          </a>
        </div>

        {saving && (
          <p className="text-xs text-[var(--color-text-muted)]">Saving…</p>
        )}
      </div>
    </div>
  );
}
