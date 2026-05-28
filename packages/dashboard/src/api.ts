const API_BASE =
  import.meta.env.DEV ? "" : `http://localhost:${import.meta.env.VITE_CONTINUUM_PORT ?? 3847}`;

export type SummaryMode = "concise" | "medium" | "detailed";

export interface Config {
  enabled: boolean;
  defaultMode: SummaryMode;
  autoSummarize: string;
  turnsBeforeAutoSummarize: number;
  port: number;
}

export interface Thread {
  id: string;
  title: string;
  project_path: string;
  tool: string;
  mode: SummaryMode;
  created_at: string;
  updated_at: string;
  summaryPreview?: string;
  turnCount?: number;
}

export interface Turn {
  id: number;
  thread_id: string;
  role: string;
  content: string;
  created_at: string;
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<T>;
}

export const api = {
  getConfig: () => fetchJson<Config>("/api/config"),
  updateConfig: (patch: Partial<Config>) =>
    fetchJson<Config>("/api/config", {
      method: "PUT",
      body: JSON.stringify(patch),
    }),
  listThreads: (q?: string) =>
    fetchJson<{ threads: Thread[]; enabled: boolean }>(
      `/api/threads${q ? `?project=${encodeURIComponent(q)}` : ""}`
    ),
  getThread: (id: string) =>
    fetchJson<{
      thread: Thread;
      turns: Turn[];
      summary: { body: string; updated_at: string } | null;
    }>(`/api/threads/${id}`),
  summarize: (id: string) =>
    fetchJson<{ body: string; usedLlm: boolean }>(`/api/threads/${id}/summarize`, {
      method: "POST",
    }),
  handoff: (id: string, mode?: SummaryMode) =>
    fetchJson<{ handoff: string }>(
      `/api/threads/${id}/handoff${mode ? `?mode=${mode}` : ""}`
    ),
  archive: (id: string) =>
    fetchJson<{ ok: boolean }>(`/api/threads/${id}/archive`, { method: "POST" }),
  setMode: (id: string, mode: SummaryMode) =>
    fetchJson<{ ok: boolean }>(`/api/threads/${id}/mode`, {
      method: "PUT",
      body: JSON.stringify({ mode }),
    }),
  importTranscript: (transcript: string, title?: string) =>
    fetchJson<{ threadId: string; turnsImported: number }>("/api/import", {
      method: "POST",
      body: JSON.stringify({ transcript, title }),
    }),
};
