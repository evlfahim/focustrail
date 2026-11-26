import type { SessionService, FocusSession } from "@focus-trail/core";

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
