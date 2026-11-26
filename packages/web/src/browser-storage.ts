import type { FocusSession, Outcome } from "@focus-trail/core/browser";
import type { StorageAdapter } from "@focus-trail/core/browser";

interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const KEY = "focus-trail:data";

/** localStorage-backed StorageAdapter for the browser. */
export class BrowserStorageAdapter implements StorageAdapter {
  constructor(private readonly kv: KV) {}

  private load(): { sessions: FocusSession[]; outcomes: Outcome[] } {
    try {
      const raw = this.kv.getItem(KEY);
      if (!raw) return { sessions: [], outcomes: [] };
      const parsed = JSON.parse(raw) as { sessions?: FocusSession[]; outcomes?: Outcome[] };
      return {
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        outcomes: Array.isArray(parsed.outcomes) ? parsed.outcomes : [],
      };
    } catch {
      return { sessions: [], outcomes: [] };
    }
  }

  private persist(data: { sessions: FocusSession[]; outcomes: Outcome[] }): void {
    this.kv.setItem(KEY, JSON.stringify(data));
  }

  async saveSession(s: FocusSession): Promise<void> {
    const d = this.load();
    const i = d.sessions.findIndex((x) => x.id === s.id);
    if (i >= 0) d.sessions[i] = s; else d.sessions.push(s);
    this.persist(d);
  }

  async getSession(id: string): Promise<FocusSession | null> {
    return this.load().sessions.find((s) => s.id === id) ?? null;
  }

  async listSessions(): Promise<FocusSession[]> {
    return this.load().sessions.slice().sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  }

  async deleteSession(id: string): Promise<void> {
    const d = this.load();
    d.sessions = d.sessions.filter((s) => s.id !== id);
    d.outcomes = d.outcomes.filter((o) => o.sessionId !== id);
    this.persist(d);
  }

  async saveOutcome(o: Outcome): Promise<void> {
    const d = this.load();
    const i = d.outcomes.findIndex((x) => x.id === o.id);
    if (i >= 0) d.outcomes[i] = o; else d.outcomes.push(o);
    this.persist(d);
  }

  async getOutcome(id: string): Promise<Outcome | null> {
    return this.load().outcomes.find((o) => o.id === id) ?? null;
  }

  async listOutcomes(): Promise<Outcome[]> {
    return this.load().outcomes.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async deleteOutcome(id: string): Promise<void> {
    const d = this.load();
    d.outcomes = d.outcomes.filter((o) => o.id !== id);
    this.persist(d);
  }

  async close(): Promise<void> {}
}
