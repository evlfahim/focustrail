import { SessionService, OutcomeService, WeeklyRollupService, generateNarrative, ExportService, isoWeekBounds, type FocusSession, type Outcome, type OutcomeInput, type WeeklyRollup, type Narrative, type ExportOptions, type ExportPrivacy } from "@focus-trail/core/browser";
import { BrowserStorageAdapter } from "./browser-storage.js";

export interface WebAppDeps {
  storage: BrowserStorageAdapter;
  now?: () => string;
  newId?: () => string;
}

export interface DayFocus {
  date: string; // YYYY-MM-DD
  minutes: number;
  sessions: number;
}

/** UI-facing controller: thin wrapper over SessionService + OutcomeService. */
export class WebApp {
  readonly service: SessionService;
  readonly outcomes: OutcomeService;
  readonly storage: BrowserStorageAdapter;
  private readonly now: () => string;
  private readonly newId: () => string;

  constructor(deps: WebAppDeps) {
    this.storage = deps.storage;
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

  /** Weekly rollup for the week containing `date` (defaults to now). */
  async weekly(date?: string): Promise<WeeklyRollup> {
    const svc = new WeeklyRollupService(this.storage);
    return svc.rollup(date ?? this.now());
  }

  /** Deterministic (or LLM-hooked) narrative for the week. */
  async narrative(date?: string, llm?: (prompt: string) => Promise<string> | string): Promise<Narrative> {
    const rollup = await this.weekly(date);
    return generateNarrative(rollup, { llm });
  }

  /** Shareable export (html/markdown/pdf) with privacy toggles. */
  async export(format: ExportOptions["format"], privacy: Partial<ExportPrivacy> = {}, date?: string): Promise<string> {
    const rollup = await this.weekly(date);
    const incNote = privacy.includeNote ?? true;
    const incFiles = privacy.includeFiles ?? true;
    const incTasks = privacy.includeTasks ?? true;
    const sanitized: WeeklyRollup = {
      ...rollup,
      outcomes: rollup.outcomes.map((o) => ({
        ...o,
        note: incNote ? o.note : "",
        files: incFiles ? o.files : [],
        tasks: incTasks ? o.tasks : [],
      })),
    };
    const narrative = await generateNarrative(sanitized);
    const svc = new ExportService();
    return svc.export({ rollup: sanitized, narrative: narrative.text }, { format, privacy: { includeNote: incNote, includeFiles: incFiles, includeTasks: incTasks } });
  }

  /** Per-day focus minutes for the week containing `date` (Mon..Sun). */
  async weekDays(date?: string): Promise<DayFocus[]> {
    const ref = date ?? this.now();
    const { weekStart, weekEnd } = isoWeekBounds(new Date(ref));
    const sessions = await this.list();
    const days: DayFocus[] = [];
    const start = new Date(weekStart + "T00:00:00Z");
    const end = new Date(weekEnd + "T00:00:00Z");
    for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      const key = d.toISOString().slice(0, 10);
      const inDay = sessions.filter((s) => s.status === "completed" && s.startedAt.slice(0, 10) === key);
      days.push({
        date: key,
        minutes: inDay.reduce((sum, s) => sum + s.durationMinutes, 0),
        sessions: inDay.length,
      });
    }
    return days;
  }
}
