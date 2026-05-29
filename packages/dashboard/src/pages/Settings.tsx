import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { api, type Config, type SummaryMode } from "../api";
import { CaptureStatus, PageHeader } from "../components/Layout";
import { IconExternalLink } from "../components/icons";
import { Card, CardBody } from "../components/ui/Card";
import { Input, Select } from "../components/ui/Input";
import { Toggle } from "../components/ui/Toggle";

type OutletContext = {
  enabled?: boolean;
  setEnabled?: (v: boolean) => void;
};

export default function SettingsPage() {
  const { setEnabled } = useOutletContext<OutletContext>();
  const [config, setConfig] = useState<Config | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.getConfig().then(setConfig).catch(console.error);
  }, []);

  const update = async (patch: Partial<Config>) => {
    setSaving(true);
    setSaved(false);
    try {
      const next = await api.updateConfig(patch);
      setConfig(next);
      if ("enabled" in patch) setEnabled?.(next.enabled);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  if (!config) {
    return (
      <div className="space-y-4 animate-fade-in">
        <div className="h-8 w-40 skeleton rounded" />
        <div className="h-48 skeleton rounded-xl" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Settings"
        description="Configure capture, summarization, and the local dashboard."
        action={
          saved ? (
            <span className="text-xs text-[var(--color-success)] font-medium">
              Saved
            </span>
          ) : saving ? (
            <span className="text-xs text-[var(--color-text-faint)]">
              Saving…
            </span>
          ) : null
        }
      />

      <div className="space-y-4 animate-fade-in-delay-1">
        <Card>
          <CardBody className="space-y-6">
            <Toggle
              checked={config.enabled}
              onChange={(enabled) => update({ enabled })}
              label="Continuum enabled"
              description="When off, MCP tools and hooks skip capture entirely."
            />
            <div className="pt-2">
              <CaptureStatus enabled={config.enabled} />
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="space-y-5">
            <p className="text-xs uppercase tracking-wider text-[var(--color-text-faint)] font-medium">
              Summarization
            </p>

            <div>
              <label className="text-sm font-medium">Default mode</label>
              <p className="text-xs text-[var(--color-text-muted)] mt-1 mb-2">
                Controls handoff size for new threads and copy operations.
              </p>
              <Select
                value={config.defaultMode}
                onChange={(e) =>
                  update({ defaultMode: e.target.value as SummaryMode })
                }
              >
                <option value="concise">Concise (~400 tokens)</option>
                <option value="medium">Medium (~1,200 tokens)</option>
                <option value="detailed">Detailed (~3,000 tokens)</option>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium">Auto-summarize</label>
              <p className="text-xs text-[var(--color-text-muted)] mt-1 mb-2">
                When to run incremental summarization over new turns.
              </p>
              <Select
                value={config.autoSummarize}
                onChange={(e) =>
                  update({
                    autoSummarize: e.target.value as Config["autoSummarize"],
                  })
                }
              >
                <option value="on_commit">On commit only (recommended)</option>
                <option value="every_n_turns">Every N turns</option>
              </Select>
            </div>

            {config.autoSummarize === "every_n_turns" && (
              <div>
                <label className="text-sm font-medium">
                  Turns before summarize
                </label>
                <Input
                  type="number"
                  min={3}
                  max={50}
                  value={config.turnsBeforeAutoSummarize}
                  onChange={(e) =>
                    update({
                      turnsBeforeAutoSummarize: Number(e.target.value),
                    })
                  }
                  className="mt-2"
                />
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardBody className="space-y-3">
            <p className="text-xs uppercase tracking-wider text-[var(--color-text-faint)] font-medium">
              Dashboard
            </p>
            <p className="text-sm text-[var(--color-text-muted)]">
              Served locally by the MCP process on port{" "}
              <span className="font-mono text-[var(--color-text)]">
                {config.port}
              </span>
              .
            </p>
            <a
              href={`http://localhost:${config.port}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-[var(--color-accent-bright)] hover:text-[var(--color-accent)] transition-colors"
            >
              Open dashboard
              <IconExternalLink className="w-3.5 h-3.5" />
            </a>
          </CardBody>
        </Card>

        <p className="text-xs text-[var(--color-text-faint)] px-1">
          Data is stored locally in{" "}
          <code className="font-mono">~/.continuum/</code>. No cloud sync.
        </p>
      </div>
    </div>
  );
}
