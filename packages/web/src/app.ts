import { SessionService, OutcomeService, type FocusSession, type Outcome, type OutcomeInput } from "@focus-trail/core";
import { BrowserStorageAdapter } from "./browser-storage.js";

export interface WebAppDeps {
  storage: BrowserStorageAdapter;
  now?: () => string;
  newId?: () => string;
}

/** UI-facing controller: thin wrapper over SessionService + OutcomeService. */
export class WebApp {
  readonly service: SessionService;
  readonly outcomes: OutcomeService;
  private readonly now: () => string;
  private readonly newId: () => string;

  constructor(deps: WebAppDeps) {
    this.service = new SessionService(deps.storage);
    this.outcomes = new OutcomeService(deps.storage);
    this.now = deps.now ?? (() => new Date().toISOString());
    this.newId = deps.newId ?? (() => `s-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  }

  async start(tags: string[] = []): Promise<FocusSession> {
    return this.service.start(this.newId(), this.now(), tags);
  }

  async pause(id: string): Promise<FocusSession> {
    return this.service.pause(id, this.now());
  }

  async resume(id: string): Promise<FocusSession> {
    return this.service.resume(id, this.now());
  }

  async complete(id: string): Promise<FocusSession> {
    return this.service.complete(id, this.now());
  }

  async cancel(id: string): Promise<FocusSession> {
    return this.service.cancel(id, this.now());
  }

  async interrupt(id: string): Promise<FocusSession> {
    return this.service.interrupt(id);
  }

  async captureOutcome(sessionId: string, input: OutcomeInput): Promise<Outcome> {
    return this.outcomes.add(sessionId, `o-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, this.now(), input);
  }

  async list(): Promise<FocusSession[]> {
    return this.service.list();
  }

  async listOutcomes(): Promise<Outcome[]> {
    return this.outcomes.list();
  }

  async active(): Promise<FocusSession | null> {
    return this.service.active();
  }
}
