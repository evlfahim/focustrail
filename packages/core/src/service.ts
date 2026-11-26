import type { FocusSession } from "./schema.js";
import { createSession } from "./schema.js";
import type { StorageAdapter } from "./storage.js";
import { start, pause, resume, complete, cancel, recordInterruption } from "./pomodoro.js";

/**
 * SessionService: high-level session logging over a StorageAdapter.
 * Each mutating call persists the session before returning.
 */
export class SessionService {
  constructor(private readonly storage: StorageAdapter) {}

  async start(id: string, now: string, tags: string[] = []): Promise<FocusSession> {
    const s = start({ ...createSession(id, now), tags: [...tags] }, now);
    await this.storage.saveSession(s);
    return s;
  }

  async pause(id: string, now: string): Promise<FocusSession> {
    const s = await this.mustGet(id);
    const next = pause(s, now);
    await this.storage.saveSession(next);
    return next;
  }

  async resume(id: string, now: string): Promise<FocusSession> {
    const s = await this.mustGet(id);
    const next = resume(s, now);
    await this.storage.saveSession(next);
    return next;
  }

  async complete(id: string, now: string): Promise<FocusSession> {
    const s = await this.mustGet(id);
    const next = complete(s, now);
    await this.storage.saveSession(next);
    return next;
  }

  async cancel(id: string, now: string): Promise<FocusSession> {
    const s = await this.mustGet(id);
    const next = cancel(s, now);
    await this.storage.saveSession(next);
    return next;
  }

  async interrupt(id: string): Promise<FocusSession> {
    const s = await this.mustGet(id);
    const next = recordInterruption(s);
    await this.storage.saveSession(next);
    return next;
  }

  async get(id: string): Promise<FocusSession | null> {
    return this.storage.getSession(id);
  }

  async list(): Promise<FocusSession[]> {
    return this.storage.listSessions();
  }

  async active(): Promise<FocusSession | null> {
    const all = await this.storage.listSessions();
    return all.find((s) => s.status === "active" || s.status === "paused") ?? null;
  }

  private async mustGet(id: string): Promise<FocusSession> {
    const s = await this.storage.getSession(id);
    if (!s) throw new Error(`session not found: ${id}`);
    return s;
  }
}
