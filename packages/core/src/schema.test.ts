import { describe, expect, it } from "vitest";
import {
  createOutcome,
  createSession,
  isoWeekBounds,
  validateOutcome,
  validateSession,
} from "./index.js";

describe("schema", () => {
  it("creates a valid session", () => {
    const s = createSession("s1", "2025-01-06T09:00:00.000Z");
    expect(validateSession(s)).toEqual([]);
    expect(s.status).toBe("active");
  });

  it("rejects invalid sessions", () => {
    expect(validateSession(null)).not.toEqual([]);
    expect(validateSession({ id: "", startedAt: "nope", durationMinutes: -1, tags: [1], status: "bogus", interruptions: -1 })).not.toEqual([]);
  });

  it("creates a valid outcome with default privacy", () => {
    const o = createOutcome("o1", "s1", "2025-01-06T10:00:00.000Z", { note: "did work" });
    expect(validateOutcome(o)).toEqual([]);
    expect(o.privacy.includeNote).toBe(true);
    expect(o.privacy.includeFiles).toBe(false);
  });

  it("rejects invalid outcomes", () => {
    expect(validateOutcome({ id: "", sessionId: "s1", note: 5, tags: "x", files: [], tasks: [], privacy: {}, createdAt: "bad" })).not.toEqual([]);
  });

  it("computes ISO week bounds (Monday-Sunday)", () => {
    // 2025-01-08 is a Wednesday
    const { weekStart, weekEnd } = isoWeekBounds(new Date("2025-01-08T12:00:00Z"));
    expect(weekStart).toBe("2025-01-06");
    expect(weekEnd).toBe("2025-01-12");
  });

  it("handles Sunday correctly (belongs to prior Monday week)", () => {
    const { weekStart, weekEnd } = isoWeekBounds(new Date("2025-01-12T12:00:00Z"));
    expect(weekStart).toBe("2025-01-06");
    expect(weekEnd).toBe("2025-01-12");
  });
});
