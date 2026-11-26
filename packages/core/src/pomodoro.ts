import type { FocusSession } from "./schema.js";

export class PomodoroError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PomodoroError";
  }
}

function ms(a: string, b: string): number {
  return Date.parse(b) - Date.parse(a);
}

function elapsedMs(s: FocusSession, now: string): number {
  const base = s.accumulatedMs ?? 0;
  if (s.status === "active") return base + Math.max(0, ms(s.startedAt, now));
  return base;
}

function minutes(msTotal: number): number {
  return Math.round((msTotal / 60000) * 100) / 100;
}

/** Start a fresh session (or restart an existing one). */
export function start(session: FocusSession, now: string): FocusSession {
  if (session.status === "completed" || session.status === "cancelled") {
    throw new PomodoroError(`cannot start a ${session.status} session`);
  }
  return {
    ...session,
    startedAt: now,
    endedAt: null,
    durationMinutes: 0,
    status: "active",
    pausedAt: null,
    accumulatedMs: 0,
  };
}

/** Pause an active session. */
export function pause(session: FocusSession, now: string): FocusSession {
  if (session.status !== "active") throw new PomodoroError("only an active session can be paused");
  return {
    ...session,
    status: "paused",
    pausedAt: now,
    accumulatedMs: elapsedMs(session, now),
  };
}

/** Resume a paused session. */
export function resume(session: FocusSession, now: string): FocusSession {
  if (session.status !== "paused") throw new PomodoroError("only a paused session can be resumed");
  return { ...session, status: "active", startedAt: now, pausedAt: null };
}

/** Complete an active or paused session. */
export function complete(session: FocusSession, now: string): FocusSession {
  if (session.status !== "active" && session.status !== "paused")
    throw new PomodoroError(`cannot complete a ${session.status} session`);
  return {
    ...session,
    status: "completed",
    endedAt: now,
    pausedAt: null,
    durationMinutes: minutes(elapsedMs(session, now)),
  };
}

/** Cancel an active or paused session. */
export function cancel(session: FocusSession, now: string): FocusSession {
  if (session.status !== "active" && session.status !== "paused")
    throw new PomodoroError(`cannot cancel a ${session.status} session`);
  return {
    ...session,
    status: "cancelled",
    endedAt: now,
    pausedAt: null,
    durationMinutes: minutes(elapsedMs(session, now)),
  };
}

/** Record an interruption on an active or paused session. */
export function recordInterruption(session: FocusSession): FocusSession {
  if (session.status !== "active" && session.status !== "paused")
    throw new PomodoroError(`cannot record interruption on a ${session.status} session`);
  return { ...session, interruptions: session.interruptions + 1 };
}
