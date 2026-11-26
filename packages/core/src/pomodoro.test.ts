import { describe, it, expect } from "vitest";
import { createSession } from "./schema.js";
import { start, pause, resume, complete, cancel, recordInterruption, PomodoroError } from "./pomodoro.js";

const t0 = "2026-11-26T10:00:00.000Z";
const t1 = "2026-11-26T10:25:00.000Z";
const t2 = "2026-11-26T10:30:00.000Z";
const t3 = "2026-11-26T10:50:00.000Z";

describe("pomodoro state machine", () => {
  it("starts a session", () => {
    const s = start(createSession("s1", t0), t0);
    expect(s.status).toBe("active");
    expect(s.startedAt).toBe(t0);
    expect(s.durationMinutes).toBe(0);
  });

  it("pauses and resumes, accumulating time", () => {
    let s = start(createSession("s1", t0), t0);
    s = pause(s, t1); // 25 min
    expect(s.status).toBe("paused");
    expect(s.accumulatedMs).toBe(25 * 60000);
    s = resume(s, t2);
    expect(s.status).toBe("active");
    s = complete(s, t3); // 20 more min
    expect(s.status).toBe("completed");
    expect(s.durationMinutes).toBe(45);
    expect(s.endedAt).toBe(t3);
  });

  it("completes an active session", () => {
    let s = start(createSession("s1", t0), t0);
    s = complete(s, t1);
    expect(s.durationMinutes).toBe(25);
  });

  it("cancels a session", () => {
    let s = start(createSession("s1", t0), t0);
    s = cancel(s, t1);
    expect(s.status).toBe("cancelled");
    expect(s.durationMinutes).toBe(25);
  });

  it("rejects invalid transitions", () => {
    let s = start(createSession("s1", t0), t0);
    s = complete(s, t1);
    expect(() => pause(s, t2)).toThrow(PomodoroError);
    expect(() => resume(s, t2)).toThrow(PomodoroError);
    expect(() => complete(s, t2)).toThrow(PomodoroError);
    expect(() => start(s, t2)).toThrow(PomodoroError);
    const p = start(createSession("s2", t0), t0);
    expect(() => resume(p, t1)).toThrow(PomodoroError);
  });

  it("records interruptions", () => {
    let s = start(createSession("s1", t0), t0);
    s = recordInterruption(s);
    s = recordInterruption(s);
    expect(s.interruptions).toBe(2);
    s = complete(s, t1);
    expect(() => recordInterruption(s)).toThrow(PomodoroError);
  });
});
