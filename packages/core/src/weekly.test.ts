import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JsonStorageAdapter } from "./storage.js";
import { WeeklyRollupService } from "./weekly.js";
import { createSession, createOutcome } from "./schema.js";
import type { FocusSession } from "./schema.js";

let dir: string;
let storage: JsonStorageAdapter;

function session(id: string, startedAt: string, status: FocusSession["status"], durationMinutes = 25, tags: string[] = [], interruptions = 0): FocusSession {
  return { ...createSession(id, startedAt), status, durationMinutes, tags, interruptions, endedAt: status === "completed" || status === "cancelled" ? startedAt : null };
}

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "focus-weekly-"));
  storage = new JsonStorageAdapter(join(dir, "data.json"));
});

afterEach(async () => {
  await storage.close();
  await rm(dir, { recursive: true, force: true });
});

describe("WeeklyRollupService", () => {
  it("groups sessions by ISO week and sums focus minutes", async () => {
    // 2026-11-23 is a Monday; 2026-11-29 Sunday; 2026-11-30 next week
    await storage.saveSession(session("a", "2026-11-23T10:00:00Z", "completed", 25, ["deep-work"]));
    await storage.saveSession(session("b", "2026-11-25T10:00:00Z", "completed", 50, ["deep-work", "bugfix"]));
    await storage.saveSession(session("c", "2026-11-30T10:00:00Z", "completed", 30, ["other"]));
    const svc = new WeeklyRollupService(storage);
    const r = await svc.rollup("2026-11-24T12:00:00Z");
    expect(r.weekStart).toBe("2026-11-23");
    expect(r.weekEnd).toBe("2026-11-29");
    expect(r.sessionCount).toBe(2);
    expect(r.completedCount).toBe(2);
    expect(r.focusMinutes).toBe(75);
    expect(r.topTags[0]).toEqual({ tag: "deep-work", count: 2 });
  });

  it("counts cancelled sessions and interruptions", async () => {
    await storage.saveSession(session("a", "2026-11-23T10:00:00Z", "cancelled", 10, [], 3));
    await storage.saveSession(session("b", "2026-11-24T10:00:00Z", "completed", 20, [], 1));
    const r = await new WeeklyRollupService(storage).rollup("2026-11-24");
    expect(r.cancelledCount).toBe(1);
    expect(r.interruptions).toBe(4);
    expect(r.focusMinutes).toBe(20); // cancelled excluded
  });

  it("includes sanitized outcomes and their tags in top tags", async () => {
    await storage.saveSession(session("a", "2026-11-23T10:00:00Z", "completed", 25, ["work"]));
    const outcome = createOutcome("o1", "a", "2026-11-23T11:00:00Z", {
      note: "shipped feature", tags: ["shipping"], files: ["a.ts"], tasks: ["task1"],
      privacy: { includeNote: true, includeFiles: false, includeTasks: true },
    });
    await storage.saveOutcome(outcome);
    const r = await new WeeklyRollupService(storage).rollup("2026-11-23");
    expect(r.outcomes).toHaveLength(1);
    expect(r.outcomes[0].note).toBe("shipped feature");
    expect(r.outcomes[0].files).toEqual([]); // privacy stripped
    expect(r.outcomes[0].tasks).toEqual(["task1"]);
    const shipping = r.topTags.find((t) => t.tag === "shipping");
    expect(shipping?.count).toBe(1);
  });

  it("throws on invalid date", async () => {
    await expect(new WeeklyRollupService(storage).rollup("not-a-date")).rejects.toThrow();
  });
});
