import { describe, it, expect } from "vitest";
import { buildNarrativePrompt, deterministicNarrative, generateNarrative } from "./narrative.js";
import type { WeeklyRollup } from "./schema.js";

const base: WeeklyRollup = {
  weekStart: "2026-11-23",
  weekEnd: "2026-11-29",
  focusMinutes: 150,
  sessionCount: 5,
  completedCount: 4,
  cancelledCount: 1,
  interruptions: 3,
  topTags: [{ tag: "deep-work", count: 3 }, { tag: "docs", count: 2 }],
  outcomes: [
    { sessionId: "s1", note: "Built the narrative generator", tags: ["deep-work"], files: ["a.ts"], tasks: ["write narrative"] },
    { sessionId: "s2", note: "", tags: ["docs"], files: [], tasks: ["update README"] },
  ],
};

describe("deterministicNarrative", () => {
  it("summarizes focus time, sessions, interruptions, tags, outcomes", () => {
    const text = deterministicNarrative(base);
    expect(text).toContain("2h 30m");
    expect(text).toContain("4 completed");
    expect(text).toContain("1 cancelled");
    expect(text).toContain("interrupted 3 times");
    expect(text).toContain("deep-work");
    expect(text).toContain("Built the narrative generator");
    expect(text).toContain("write narrative");
  });

  it("handles empty week", () => {
    const empty: WeeklyRollup = { ...base, focusMinutes: 0, sessionCount: 0, completedCount: 0, cancelledCount: 0, interruptions: 0, topTags: [], outcomes: [] };
    expect(deterministicNarrative(empty)).toBe("No focus sessions recorded this week.");
  });

  it("handles singular minute/hour formatting", () => {
    const r = { ...base, focusMinutes: 45, completedCount: 1, sessionCount: 1, cancelledCount: 0, interruptions: 1, outcomes: [] };
    const text = deterministicNarrative(r);
    expect(text).toContain("45 minutes");
    expect(text).toContain("1 completed session");
    expect(text).toContain("interrupted 1 time");
  });
});

describe("buildNarrativePrompt", () => {
  it("includes week bounds and outcomes", () => {
    const p = buildNarrativePrompt(base);
    expect(p).toContain("2026-11-23");
    expect(p).toContain("2026-11-29");
    expect(p).toContain("Built the narrative generator");
    expect(p).toContain("tasks: write narrative");
  });
});

describe("generateNarrative", () => {
  it("uses deterministic fallback by default", async () => {
    const n = await generateNarrative(base);
    expect(n.source).toBe("deterministic");
    expect(n.text).toContain("2h 30m");
    expect(n.prompt).toContain("Week");
  });

  it("uses LLM hook when provided", async () => {
    const n = await generateNarrative(base, { llm: async () => "LLM summary" });
    expect(n.source).toBe("llm");
    expect(n.text).toBe("LLM summary");
  });

  it("falls back to deterministic when LLM throws or returns empty", async () => {
    const n1 = await generateNarrative(base, { llm: async () => { throw new Error("boom"); } });
    expect(n1.source).toBe("deterministic");
    const n2 = await generateNarrative(base, { llm: async () => "  " });
    expect(n2.source).toBe("deterministic");
  });
});
