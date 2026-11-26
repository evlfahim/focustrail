/** Core domain schema for FocusTrail. */

export type SessionStatus = "active" | "paused" | "completed" | "cancelled";

export interface OutcomePrivacy {
  includeNote: boolean;
  includeFiles: boolean;
  includeTasks: boolean;
}

export interface Outcome {
  id: string;
  sessionId: string;
  note: string;
  tags: string[];
  files: string[];
  tasks: string[];
  privacy: OutcomePrivacy;
  createdAt: string;
}

export interface FocusSession {
  id: string;
  startedAt: string;
  endedAt: string | null;
  durationMinutes: number;
  tags: string[];
  status: SessionStatus;
  interruptions: number;
  outcomeId: string | null;
  /** Optional runtime fields used by the pomodoro state machine. */
  pausedAt?: string | null;
  accumulatedMs?: number;
}

export interface WeeklyRollup {
  weekStart: string; // ISO date (Monday)
  weekEnd: string; // ISO date (Sunday)
  focusMinutes: number;
  sessionCount: number;
  completedCount: number;
  cancelledCount: number;
  interruptions: number;
  topTags: Array<{ tag: string; count: number }>;
  outcomes: Array<{
    sessionId: string;
    note: string;
    tags: string[];
    files: string[];
    tasks: string[];
  }>;
}

export const DEFAULT_PRIVACY: OutcomePrivacy = {
  includeNote: true,
  includeFiles: false,
  includeTasks: true,
};

export function createSession(id: string, startedAt: string): FocusSession {
  return {
    id,
    startedAt,
    endedAt: null,
    durationMinutes: 0,
    tags: [],
    status: "active",
    interruptions: 0,
    outcomeId: null,
  };
}

export function createOutcome(
  id: string,
  sessionId: string,
  createdAt: string,
  partial: Partial<Omit<Outcome, "id" | "sessionId" | "createdAt">> = {},
): Outcome {
  return {
    id,
    sessionId,
    note: partial.note ?? "",
    tags: partial.tags ?? [],
    files: partial.files ?? [],
    tasks: partial.tasks ?? [],
    privacy: partial.privacy ?? { ...DEFAULT_PRIVACY },
    createdAt,
  };
}

/** Validate a session object; returns list of problems (empty = valid). */
export function validateSession(s: unknown): string[] {
  const problems: string[] = [];
  if (typeof s !== "object" || s === null) return ["session must be an object"];
  const o = s as Record<string, unknown>;
  if (typeof o.id !== "string" || o.id.length === 0) problems.push("id required");
  if (typeof o.startedAt !== "string" || Number.isNaN(Date.parse(o.startedAt)))
    problems.push("startedAt must be an ISO date string");
  if (o.endedAt !== null && (typeof o.endedAt !== "string" || Number.isNaN(Date.parse(o.endedAt))))
    problems.push("endedAt must be null or an ISO date string");
  if (typeof o.durationMinutes !== "number" || o.durationMinutes < 0)
    problems.push("durationMinutes must be a non-negative number");
  if (!Array.isArray(o.tags) || o.tags.some((t) => typeof t !== "string"))
    problems.push("tags must be a string array");
  const validStatuses: SessionStatus[] = ["active", "paused", "completed", "cancelled"];
  if (!validStatuses.includes(o.status as SessionStatus)) problems.push("invalid status");
  if (typeof o.interruptions !== "number" || o.interruptions < 0)
    problems.push("interruptions must be a non-negative number");
  return problems;
}

/** Validate an outcome object; returns list of problems (empty = valid). */
export function validateOutcome(o: unknown): string[] {
  const problems: string[] = [];
  if (typeof o !== "object" || o === null) return ["outcome must be an object"];
  const x = o as Record<string, unknown>;
  if (typeof x.id !== "string" || x.id.length === 0) problems.push("id required");
  if (typeof x.sessionId !== "string" || x.sessionId.length === 0)
    problems.push("sessionId required");
  if (typeof x.note !== "string") problems.push("note must be a string");
  for (const key of ["tags", "files", "tasks"] as const) {
    if (!Array.isArray(x[key]) || (x[key] as unknown[]).some((v) => typeof v !== "string"))
      problems.push(`${key} must be a string array`);
  }
  const p = x.privacy as Record<string, unknown> | undefined;
  if (typeof p !== "object" || p === null) {
    problems.push("privacy required");
  } else {
    for (const key of ["includeNote", "includeFiles", "includeTasks"] as const) {
      if (typeof p[key] !== "boolean") problems.push(`privacy.${key} must be boolean`);
    }
  }
  if (typeof x.createdAt !== "string" || Number.isNaN(Date.parse(x.createdAt)))
    problems.push("createdAt must be an ISO date string");
  return problems;
}

/** ISO week (Monday start) bounds for a date. */
export function isoWeekBounds(date: Date): { weekStart: string; weekEnd: string } {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay(); // 0=Sun..6=Sat
  const diff = (day + 6) % 7; // days since Monday
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() - diff);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  const fmt = (x: Date) => x.toISOString().slice(0, 10);
  return { weekStart: fmt(monday), weekEnd: fmt(sunday) };
}
