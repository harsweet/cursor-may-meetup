import type { ReactNode } from "react";
import { Routes, Route, Link, useLocation } from "react-router-dom";
import ThreadsPage from "./pages/Threads";
import ThreadDetailPage from "./pages/ThreadDetail";
import SettingsPage from "./pages/Settings";

export default function App() {
  const loc = useLocation();

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-indigo-500/25">
              C
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight group-hover:text-indigo-300 transition-colors">
                Continuum
              </h1>
              <p className="text-xs text-[var(--color-text-muted)]">
                Cross-tool memory & handoff
              </p>
            </div>
          </Link>
          <nav className="flex gap-1 text-sm">
            <NavLink to="/" active={loc.pathname === "/"}>
              Threads
            </NavLink>
            <NavLink to="/settings" active={loc.pathname === "/settings"}>
              Settings
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-8">
        <Routes>
          <Route path="/" element={<ThreadsPage />} />
          <Route path="/thread/:id" element={<ThreadDetailPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </main>
    </div>
  );
}

function NavLink({
  to,
  children,
  active,
}: {
  to: string;
  children: ReactNode;
  active: boolean;
}) {
  return (
    <Link
      to={to}
      className={`px-4 py-2 rounded-lg transition-colors ${
        active
          ? "bg-indigo-500/15 text-indigo-300"
          : "text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-white/5"
      }`}
    >
      {children}
    </Link>
  );
}
