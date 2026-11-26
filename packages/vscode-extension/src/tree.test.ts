import { describe, it, expect } from "vitest";
import { buildTreeModel } from "./tree.js";
import type { FocusSession, Outcome } from "@focus-trail/core";

const session = (id: string, status: FocusSession["status"], startedAt = "2026-11-26T09:00:00.000Z"): FocusSession => ({
  id,
  startedAt,
  endedAt: "2026-11-26T09:25:00.000Z",
  durationMinutes: 25,
  tags: [],
  status,
  interruptions: 0,
  outcomeId: null,
});

const outcome = (id: string, sessionId: string, note: string): Outcome => ({
  id,
  sessionId,
  note,
  tags: ["deep-work"],
  files: [],
  tasks: [],
  createdAt: "2026-11-26T09:30:00.000Z",
  privacy: { includeNote: true, includeFiles: true, includeTasks: true },
});

describe("buildTreeModel", () => {
  it("lists sessions newest first with outcomes nested", () => {
    const nodes = buildTreeModel(
      [session("a", "completed", "2026-11-26T09:00:00.000Z"), session("b", "active", "2026-11-26T10:00:00.000Z")],
      [outcome("o1", "a", "did work")],
    );
    expect(nodes[0].id).toBe("session:b");
    expect(nodes.some((n) => n.id === "outcome:o1")).toBe(true);
  });

  it("handles empty input", () => {
    expect(buildTreeModel([], [])).toEqual([]);
  });
});
