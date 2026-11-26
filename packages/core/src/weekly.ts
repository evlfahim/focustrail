import type { Outcome, WeeklyRollup } from "./schema.js";
import { isoWeekBounds } from "./schema.js";
import type { StorageAdapter } from "./storage.js";
import { OutcomeService } from "./outcome.js";

export class WeeklyRollupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WeeklyRollupError";
  }
}

function toDate(input: Date | string): Date {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) throw new WeeklyRollupError(`invalid date: ${input}`);
  return d;
}

/** Weekly rollup generator: ISO-week grouping, focus minutes, top tags, outcomes. */
export class WeeklyRollupService {
  constructor(
    private readonly storage: StorageAdapter,
    private readonly outcomeService: OutcomeService = new OutcomeService(storage),
  ) {}

  async rollup(date: Date | string, topTagLimit = 5): Promise<WeeklyRollup> {
    const { weekStart, weekEnd } = isoWeekBounds(toDate(date));
    const sessions = await this.storage.listSessions();
    const outcomes = await this.storage.listOutcomes();

    const inWeek = sessions.filter((s) => {
      const d = s.startedAt.slice(0, 10);
      return d >= weekStart && d <= weekEnd;
    });

    const completed = inWeek.filter((s) => s.status === "completed");
    const cancelled = inWeek.filter((s) => s.status === "cancelled");

    const tagCounts = new Map<string, number>();
    const bump = (tag: string) => tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    for (const s of inWeek) for (const t of s.tags) bump(t);

    const sessionIds = new Set(inWeek.map((s) => s.id));
    const weekOutcomes: Outcome[] = [];
    for (const o of outcomes) {
      if (sessionIds.has(o.sessionId)) {
        const sanitized = this.outcomeService.sanitize(o);
        weekOutcomes.push(sanitized);
        for (const t of sanitized.tags) bump(t);
      }
    }

    const topTags = [...tagCounts.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
      .slice(0, topTagLimit);

    return {
      weekStart,
      weekEnd,
      focusMinutes: completed.reduce((sum, s) => sum + s.durationMinutes, 0),
      sessionCount: inWeek.length,
      completedCount: completed.length,
      cancelledCount: cancelled.length,
      interruptions: inWeek.reduce((sum, s) => sum + s.interruptions, 0),
      topTags,
      outcomes: weekOutcomes.map((o) => ({
        sessionId: o.sessionId,
        note: o.note,
        tags: [...o.tags],
        files: [...o.files],
        tasks: [...o.tasks],
      })),
    };
  }
}
