import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { ensureDataDir } from "./config.js";
import type { SummaryMode } from "./types.js";

export interface ThreadRow {
  id: string;
  title: string;
  project_path: string;
  tool: string;
  mode: SummaryMode;
  created_at: string;
  updated_at: string;
  archived: number;
}

export interface TurnRow {
  id: number;
  thread_id: string;
  role: string;
  content: string;
  created_at: string;
}

export interface SummaryRow {
  thread_id: string;
  body: string;
  token_estimate: number;
  updated_at: string;
  summarized_through_turn_id: number | null;
}

let db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (db) return db;
  const dir = ensureDataDir();
  db = new DatabaseSync(path.join(dir, "data.db"));
  initSchema(db);
  return db;
}

function initSchema(database: DatabaseSync): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS threads (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL DEFAULT 'Untitled thread',
      project_path TEXT NOT NULL DEFAULT '',
      tool TEXT NOT NULL DEFAULT 'unknown',
      mode TEXT NOT NULL DEFAULT 'medium',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      archived INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS turns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      thread_id TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_turns_thread ON turns(thread_id);

    CREATE TABLE IF NOT EXISTS summaries (
      thread_id TEXT PRIMARY KEY REFERENCES threads(id) ON DELETE CASCADE,
      body TEXT NOT NULL DEFAULT '',
      token_estimate INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      summarized_through_turn_id INTEGER
    );

    CREATE TABLE IF NOT EXISTS active_session (
      key TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL
    );
  `);
}

export function getOrCreateActiveThread(
  projectPath: string,
  tool: string,
  title?: string
): ThreadRow {
  const database = getDb();
  const now = new Date().toISOString();
  const sessionKey = `project:${projectPath || process.cwd()}`;

  const existing = database
    .prepare("SELECT thread_id FROM active_session WHERE key = ?")
    .get(sessionKey) as { thread_id: string } | undefined;

  if (existing) {
    const thread = database
      .prepare("SELECT * FROM threads WHERE id = ? AND archived = 0")
      .get(existing.thread_id) as unknown as ThreadRow | undefined;
    if (thread) return thread;
  }

  const id = randomUUID();
  const threadTitle = title ?? `Session ${new Date().toLocaleString()}`;
  database
    .prepare(
      `INSERT INTO threads (id, title, project_path, tool, mode, created_at, updated_at, archived)
       VALUES (?, ?, ?, ?, 'medium', ?, ?, 0)`
    )
    .run(id, threadTitle, projectPath || process.cwd(), tool, now, now);

  database
    .prepare(
      `INSERT OR REPLACE INTO active_session (key, thread_id) VALUES (?, ?)`
    )
    .run(sessionKey, id);

  database
    .prepare(
      `INSERT INTO summaries (thread_id, body, token_estimate, updated_at, summarized_through_turn_id)
       VALUES (?, '', 0, ?, NULL)`
    )
    .run(id, now);

  return database.prepare("SELECT * FROM threads WHERE id = ?").get(id) as unknown as ThreadRow;
}

export function appendTurn(
  threadId: string,
  role: "user" | "assistant" | "system",
  content: string
): TurnRow {
  const database = getDb();
  const now = new Date().toISOString();
  const result = database
    .prepare(
      `INSERT INTO turns (thread_id, role, content, created_at) VALUES (?, ?, ?, ?)`
    )
    .run(threadId, role, content, now);

  database
    .prepare("UPDATE threads SET updated_at = ? WHERE id = ?")
    .run(now, threadId);

  return database
    .prepare("SELECT * FROM turns WHERE id = ?")
    .get(Number(result.lastInsertRowid)) as unknown as TurnRow;
}

export function getThread(id: string): ThreadRow | undefined {
  return getDb()
    .prepare("SELECT * FROM threads WHERE id = ?")
    .get(id) as ThreadRow | undefined;
}

export function listThreads(opts: {
  limit?: number;
  project?: string;
  includeArchived?: boolean;
}): ThreadRow[] {
  const limit = opts.limit ?? 50;
  let sql = "SELECT * FROM threads WHERE 1=1";
  const params: (string | number)[] = [];

  if (!opts.includeArchived) {
    sql += " AND archived = 0";
  }
  if (opts.project) {
    sql += " AND project_path LIKE ?";
    params.push(`%${opts.project}%`);
  }
  sql += " ORDER BY updated_at DESC LIMIT ?";
  params.push(limit);

  return getDb().prepare(sql).all(...params) as unknown as ThreadRow[];
}

export function getTurns(threadId: string, limit?: number): TurnRow[] {
  if (limit) {
    return getDb()
      .prepare(
        "SELECT * FROM turns WHERE thread_id = ? ORDER BY id ASC LIMIT ?"
      )
      .all(threadId, limit) as unknown as TurnRow[];
  }
  return getDb()
    .prepare("SELECT * FROM turns WHERE thread_id = ? ORDER BY id ASC")
    .all(threadId) as unknown as TurnRow[];
}

export function getTurnsSince(
  threadId: string,
  afterTurnId: number | null
): TurnRow[] {
  if (afterTurnId === null) {
    return getTurns(threadId);
  }
  return getDb()
    .prepare(
      "SELECT * FROM turns WHERE thread_id = ? AND id > ? ORDER BY id ASC"
    )
    .all(threadId, afterTurnId) as unknown as TurnRow[];
}

export function getSummary(threadId: string): SummaryRow | undefined {
  return getDb()
    .prepare("SELECT * FROM summaries WHERE thread_id = ?")
    .get(threadId) as unknown as SummaryRow | undefined;
}

export function saveSummary(
  threadId: string,
  body: string,
  throughTurnId: number | null
): void {
  const now = new Date().toISOString();
  const tokenEstimate = Math.ceil(body.length / 4);
  getDb()
    .prepare(
      `INSERT INTO summaries (thread_id, body, token_estimate, updated_at, summarized_through_turn_id)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(thread_id) DO UPDATE SET
         body = excluded.body,
         token_estimate = excluded.token_estimate,
         updated_at = excluded.updated_at,
         summarized_through_turn_id = excluded.summarized_through_turn_id`
    )
    .run(threadId, body, tokenEstimate, now, throughTurnId);
}

export function setThreadMode(threadId: string, mode: SummaryMode): void {
  getDb()
    .prepare("UPDATE threads SET mode = ?, updated_at = ? WHERE id = ?")
    .run(mode, new Date().toISOString(), threadId);
}

export function archiveThread(threadId: string): void {
  getDb()
    .prepare("UPDATE threads SET archived = 1, updated_at = ? WHERE id = ?")
    .run(new Date().toISOString(), threadId);
}

export function countTurnsSinceSummary(threadId: string): number {
  const summary = getSummary(threadId);
  const through = summary?.summarized_through_turn_id ?? null;
  if (through === null) {
    const row = getDb()
      .prepare("SELECT COUNT(*) as c FROM turns WHERE thread_id = ?")
      .get(threadId) as { c: number };
    return row.c;
  }
  const row = getDb()
    .prepare(
      "SELECT COUNT(*) as c FROM turns WHERE thread_id = ? AND id > ?"
    )
    .get(threadId, through) as { c: number };
  return row.c;
}

export function getLastTurnId(threadId: string): number | null {
  const row = getDb()
    .prepare(
      "SELECT id FROM turns WHERE thread_id = ? ORDER BY id DESC LIMIT 1"
    )
    .get(threadId) as { id: number } | undefined;
  return row?.id ?? null;
}

export function updateThreadTitle(threadId: string, title: string): void {
  getDb()
    .prepare("UPDATE threads SET title = ?, updated_at = ? WHERE id = ?")
    .run(title, new Date().toISOString(), threadId);
}

export function importTranscript(threadId: string, transcript: string): number {
  const lines = transcript.split("\n");
  let count = 0;
  let currentRole: "user" | "assistant" = "user";
  let buffer: string[] = [];

  const flush = () => {
    const text = buffer.join("\n").trim();
    if (text) {
      appendTurn(threadId, currentRole, text);
      count++;
    }
    buffer = [];
  };

  for (const line of lines) {
    const userMatch = /^(user|human):\s*/i.exec(line);
    const assistantMatch = /^(assistant|agent|claude|cursor):\s*/i.exec(line);
    if (userMatch) {
      flush();
      currentRole = "user";
      buffer.push(line.slice(userMatch[0].length));
    } else if (assistantMatch) {
      flush();
      currentRole = "assistant";
      buffer.push(line.slice(assistantMatch[0].length));
    } else {
      buffer.push(line);
    }
  }
  flush();
  return count;
}
