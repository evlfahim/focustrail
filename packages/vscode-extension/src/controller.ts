import type { SessionService, OutcomeService, FocusSession, Outcome, OutcomeInput, PrivacyService } from "@focus-trail/core";

export interface Notifier {
  info(message: string): void;
  error(message: string): void;
}

/** Pure command logic, independent of the vscode API. */
export class ExtensionController {
  constructor(
    private readonly service: SessionService,
    private readonly notifier: Notifier,
    private readonly now: () => string = () => new Date().toISOString(),
    private readonly newId: () => string = () => `s-${Date.now()}`,
    private readonly outcomes?: OutcomeService,
    private readonly privacy?: PrivacyService,
  ) {}

  async start(): Promise<FocusSession | null> {
    const existing = await this.service.active();
    if (existing) {
      this.notifier.info(`FocusTrail: session already ${existing.status}`);
      return null;
    }
    const id = this.newId();
    const s = await this.service.start(id, this.now());
    this.notifier.info(`FocusTrail: started ${id}`);
    return s;
  }

  async pause(): Promise<FocusSession | null> {
    return this.withActive((svc, s) => svc.pause(s.id, this.now()));
  }

  async resume(): Promise<FocusSession | null> {
    return this.withActive((svc, s) => svc.resume(s.id, this.now()));
  }

  async complete(): Promise<FocusSession | null> {
    return this.withActive((svc, s) => svc.complete(s.id, this.now()));
  }

  async cancel(): Promise<FocusSession | null> {
    return this.withActive((svc, s) => svc.cancel(s.id, this.now()));
  }

  async interrupt(): Promise<FocusSession | null> {
    return this.withActive((svc, s) => svc.interrupt(s.id));
  }

  async captureOutcome(input: OutcomeInput): Promise<Outcome | null> {
    if (!this.outcomes) {
      this.notifier.error("FocusTrail: outcome capture unavailable");
      return null;
    }
    const sessions = await this.service.list();
    const completed = sessions.filter((s) => s.status === "completed" && !s.outcomeId).pop();
    if (!completed) {
      this.notifier.info("FocusTrail: no completed session awaiting an outcome");
      return null;
    }
    try {
      const o = await this.outcomes.add(completed.id, `o-${Date.now()}`, this.now(), input);
      this.notifier.info(`FocusTrail: outcome captured for ${completed.id}`);
      return o;
    } catch (err) {
      this.notifier.error(`FocusTrail: ${(err as Error).message}`);
      return null;
    }
  }

  async exportBackup(): Promise<string | null> {
    if (!this.privacy) {
      this.notifier.error("FocusTrail: backup unavailable");
      return null;
    }
    return this.privacy.exportAll();
  }

  async deleteAll(): Promise<{ sessions: number; outcomes: number } | null> {
    if (!this.privacy) {
      this.notifier.error("FocusTrail: delete unavailable");
      return null;
    }
    const counts = await this.privacy.deleteAll();
    this.notifier.info(`FocusTrail: deleted ${counts.sessions} sessions, ${counts.outcomes} outcomes`);
    return counts;
  }

  async statusText(): Promise<string> {
    const active = await this.service.active();
    return active ? `FocusTrail: ${active.status}` : "FocusTrail";
  }

  private async withActive(
    fn: (svc: SessionService, s: FocusSession) => Promise<FocusSession>,
  ): Promise<FocusSession | null> {
    const active = await this.service.active();
    if (!active) {
      this.notifier.info("FocusTrail: no active session");
      return null;
    }
    try {
      return await fn(this.service, active);
    } catch (err) {
      this.notifier.error(`FocusTrail: ${(err as Error).message}`);
      return null;
    }
  }
}
