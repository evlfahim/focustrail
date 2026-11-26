import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
// node:sqlite is experimental and not recognized by vite's builtin list; load via require.
const { DatabaseSync } = require("node:sqlite") as {
  DatabaseSync: new (path: string) => {
    exec(sql: string): void;
    prepare(sql: string): {
      run(...args: unknown[]): unknown;
      get(...args: unknown[]): unknown;
      all(...args: unknown[]): unknown[];
    };
    close(): void;
  };
};
import type { FocusSession, Outcome } from "./schema.js";

export interface StorageAdapter {
  saveSession(s: FocusSession): Promise<void>;
  getSession(id: string): Promise<FocusSession | null>;
  listSessions(): Promise<FocusSession[]>;
  deleteSession(id: string): Promise<void>;
  saveOutcome(o: Outcome): Promise<void>;
  getOutcome(id: string): Promise<Outcome | null>;
  listOutcomes(): Promise<Outcome[]>;
  deleteOutcome(id: string): Promise<void>;
  close(): Promise<void>;
}

interface JsonData {
  sessions: FocusSession[];
  outcomes: Outcome[];
}

export class JsonStorageAdapter implements StorageAdapter {
  constructor(private readonly filePath: string) {}

  private async load(): Promise<JsonData> {
    try {
      const raw = await readFile(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as Partial<JsonData>;
      return {
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        outcomes: Array.isArray(parsed.outcomes) ? parsed.outcomes : [],
      };
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return { sessions: [], outcomes: [] };
      throw err;
    }
  }

  private async persist(data: JsonData): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    await writeFile(this.filePath, JSON.stringify(data, null, 2), "utf8");
  }

  async saveSession(s: FocusSession): Promise<void> {
    const d = await this.load();
    const i = d.sessions.findIndex((x) => x.id === s.id);
    if (i >= 0) d.sessions[i] = s; else d.sessions.push(s);
    await this.persist(d);
  }

  async getSession(id: string): Promise<FocusSession | null> {
    const d = await this.load();
    return d.sessions.find((x) => x.id === id) ?? null;
  }

  async listSessions(): Promise<FocusSession[]> {
    return (await this.load()).sessions;
  }

  async deleteSession(id: string): Promise<void> {
    const d = await this.load();
    d.sessions = d.sessions.filter((x) => x.id !== id);
    d.outcomes = d.outcomes.filter((x) => x.sessionId !== id);
    await this.persist(d);
  }

  async saveOutcome(o: Outcome): Promise<void> {
    const d = await this.load();
    const i = d.outcomes.findIndex((x) => x.id === o.id);
    if (i >= 0) d.outcomes[i] = o; else d.outcomes.push(o);
    await this.persist(d);
  }

  async getOutcome(id: string): Promise<Outcome | null> {
    const d = await this.load();
    return d.outcomes.find((x) => x.id === id) ?? null;
  }

  async listOutcomes(): Promise<Outcome[]> {
    return (await this.load()).outcomes;
  }

  async deleteOutcome(id: string): Promise<void> {
    const d = await this.load();
    d.outcomes = d.outcomes.filter((x) => x.id !== id);
    await this.persist(d);
  }

  async close(): Promise<void> {}
}

export class SqliteStorageAdapter implements StorageAdapter {
  private readonly db: InstanceType<typeof DatabaseSync>;

  constructor(filePath: string) {
    this.db = new DatabaseSync(filePath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        started_at TEXT NOT NULL,
        ended_at TEXT,
        duration_minutes REAL NOT NULL,
        tags TEXT NOT NULL,
        status TEXT NOT NULL,
        interruptions INTEGER NOT NULL,
        outcome_id TEXT
      );
      CREATE TABLE IF NOT EXISTS outcomes (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        note TEXT NOT NULL,
        tags TEXT NOT NULL,
        files TEXT NOT NULL,
        tasks TEXT NOT NULL,
        privacy TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
  }

  async saveSession(s: FocusSession): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO sessions (id, started_at, ended_at, duration_minutes, tags, status, interruptions, outcome_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET started_at=excluded.started_at, ended_at=excluded.ended_at,
           duration_minutes=excluded.duration_minutes, tags=excluded.tags, status=excluded.status,
           interruptions=excluded.interruptions, outcome_id=excluded.outcome_id`,
      )
      .run(
        s.id, s.startedAt, s.endedAt, s.durationMinutes, JSON.stringify(s.tags),
        s.status, s.interruptions, s.outcomeId,
      );
  }

  async getSession(id: string): Promise<FocusSession | null> {
    const row = this.db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(id) as
      | Record<string, unknown>
      | undefined;
    return row ? this.rowToSession(row) : null;
  }

  async listSessions(): Promise<FocusSession[]> {
    const rows = this.db.prepare(`SELECT * FROM sessions ORDER BY started_at ASC`).all() as Record<
      string,
      unknown
    >[];
    return rows.map((r) => this.rowToSession(r));
  }

  async deleteSession(id: string): Promise<void> {
    this.db.prepare(`DELETE FROM outcomes WHERE session_id = ?`).run(id);
    this.db.prepare(`DELETE FROM sessions WHERE id = ?`).run(id);
  }

  async saveOutcome(o: Outcome): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO outcomes (id, session_id, note, tags, files, tasks, privacy, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET session_id=excluded.session_id, note=excluded.note,
           tags=excluded.tags, files=excluded.files, tasks=excluded.tasks,
           privacy=excluded.privacy, created_at=excluded.created_at`,
      )
      .run(
        o.id, o.sessionId, o.note, JSON.stringify(o.tags), JSON.stringify(o.files),
        JSON.stringify(o.tasks), JSON.stringify(o.privacy), o.createdAt,
      );
  }

  async getOutcome(id: string): Promise<Outcome | null> {
    const row = this.db.prepare(`SELECT * FROM outcomes WHERE id = ?`).get(id) as
      | Record<string, unknown>
      | undefined;
    return row ? this.rowToOutcome(row) : null;
  }

  async listOutcomes(): Promise<Outcome[]> {
    const rows = this.db.prepare(`SELECT * FROM outcomes ORDER BY created_at ASC`).all() as Record<
      string,
      unknown
    >[];
    return rows.map((r) => this.rowToOutcome(r));
  }

  async deleteOutcome(id: string): Promise<void> {
    this.db.prepare(`DELETE FROM outcomes WHERE id = ?`).run(id);
  }

  async close(): Promise<void> {
    this.db.close();
  }

  private rowToSession(r: Record<string, unknown>): FocusSession {
    return {
      id: r.id as string,
      startedAt: r.started_at as string,
      endedAt: (r.ended_at as string | null) ?? null,
      durationMinutes: r.duration_minutes as number,
      tags: JSON.parse(r.tags as string) as string[],
      status: r.status as FocusSession["status"],
      interruptions: r.interruptions as number,
      outcomeId: (r.outcome_id as string | null) ?? null,
    };
  }

  private rowToOutcome(r: Record<string, unknown>): Outcome {
    return {
      id: r.id as string,
      sessionId: r.session_id as string,
      note: r.note as string,
      tags: JSON.parse(r.tags as string) as string[],
      files: JSON.parse(r.files as string) as string[],
      tasks: JSON.parse(r.tasks as string) as string[],
      privacy: JSON.parse(r.privacy as string) as Outcome["privacy"],
      createdAt: r.created_at as string,
    };
  }
}
