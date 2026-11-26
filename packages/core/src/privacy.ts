import type { StorageAdapter } from "./types.js";

export class PrivacyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PrivacyError";
  }
}

/** Data-control service: full export and full deletion of local data. */
export class PrivacyService {
  constructor(private readonly storage: StorageAdapter) {}

  /** Export all local data (sessions + outcomes) as a JSON backup string. */
  async exportAll(): Promise<string> {
    const sessions = await this.storage.listSessions();
    const outcomes = await this.storage.listOutcomes();
    return JSON.stringify(
      {
        app: "focus-trail",
        version: 1,
        exportedAt: new Date().toISOString(),
        sessions,
        outcomes,
      },
      null,
      2,
    );
  }

  /** Delete every session and outcome. Returns counts of what was removed. */
  async deleteAll(): Promise<{ sessions: number; outcomes: number }> {
    const sessions = await this.storage.listSessions();
    const outcomes = await this.storage.listOutcomes();
    for (const s of sessions) await this.storage.deleteSession(s.id);
    // deleteSession cascades outcomes; remove any orphans too.
    for (const o of outcomes) {
      const still = await this.storage.getOutcome(o.id);
      if (still) await this.storage.deleteOutcome(o.id);
    }
    return { sessions: sessions.length, outcomes: outcomes.length };
  }
}
