import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "../lib/cn";
import { IconSettings, IconThreads } from "./icons";

const navItems = [
  { to: "/", label: "Threads", icon: IconThreads, end: true },
  { to: "/settings", label: "Settings", icon: IconSettings, end: false },
];

export function Layout({
  children,
  enabled,
}: {
  children: ReactNode;
  enabled?: boolean;
}) {
  const loc = useLocation();

  return (
    <div className="min-h-screen flex relative">
      <div className="app-bg">
        <div className="grid-overlay" />
      </div>

      <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface-elevated)]/60 backdrop-blur-xl relative z-10">
        <div className="p-5 border-b border-[var(--color-border)]">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-dim)] flex items-center justify-center shadow-lg shadow-[var(--color-accent)]/25">
              <span className="font-display text-lg text-white italic leading-none">
                C
              </span>
              <div className="absolute inset-0 rounded-xl bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <div>
              <h1 className="font-display text-lg text-[var(--color-text)] leading-tight">
                Continuum
              </h1>
              <p className="text-[10px] uppercase tracking-widest text-[var(--color-text-faint)]">
                Memory & handoff
              </p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 p-3 space-y-0.5">
          {navItems.map(({ to, label, icon: Icon, end }) => {
            const active = end
              ? loc.pathname === to
              : loc.pathname.startsWith(to);
            return (
              <Link
                key={to}
                to={to}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150",
                  active
                    ? "bg-[var(--color-accent)]/12 text-[var(--color-accent-bright)] font-medium"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-white/5"
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </Link>
            );
          })}
        </nav>

        {enabled !== undefined && (
          <div className="p-4 border-t border-[var(--color-border)]">
            <CaptureStatus enabled={enabled} />
          </div>
        )}
      </aside>

      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <header className="md:hidden border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]/80 backdrop-blur sticky top-0 z-20">
          <div className="px-4 py-3 flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-dim)] flex items-center justify-center">
                <span className="font-display text-sm text-white italic">C</span>
              </div>
              <span className="font-display text-base">Continuum</span>
            </Link>
            <nav className="flex gap-1">
              {navItems.map(({ to, label, end }) => {
                const active = end
                  ? loc.pathname === to
                  : loc.pathname.startsWith(to);
                return (
                  <Link
                    key={to}
                    to={to}
                    className={cn(
                      "px-3 py-1.5 rounded-md text-xs transition-colors",
                      active
                        ? "bg-[var(--color-accent)]/15 text-[var(--color-accent-bright)]"
                        : "text-[var(--color-text-muted)]"
                    )}
                  >
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </header>

        <main className="flex-1 px-4 md:px-8 py-6 md:py-10 max-w-4xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

export function CaptureStatus({ enabled }: { enabled: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs",
        enabled
          ? "bg-[var(--color-success-dim)] text-[var(--color-success)]"
          : "bg-[var(--color-surface-hover)] text-[var(--color-text-muted)]"
      )}
    >
      <span className="relative flex h-2 w-2">
        {enabled && (
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--color-success)] opacity-40" />
        )}
        <span
          className={cn(
            "relative inline-flex rounded-full h-2 w-2",
            enabled ? "bg-[var(--color-success)]" : "bg-[var(--color-text-faint)]"
          )}
        />
      </span>
      <span className="font-medium">
        {enabled ? "Capture active" : "Capture paused"}
      </span>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 animate-fade-in">
      <div>
        <h2 className="font-display text-3xl text-[var(--color-text)] tracking-tight">
          {title}
        </h2>
        {description && (
          <p className="text-sm text-[var(--color-text-muted)] mt-1.5">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
