import { describe, it, expect } from "vitest";
import { ExportService } from "./export.js";
import type { WeeklyRollup } from "./schema.js";

const rollup: WeeklyRollup = {
  weekStart: "2026-11-23",
  weekEnd: "2026-11-29",
  focusMinutes: 150,
  sessionCount: 3,
  completedCount: 2,
  cancelledCount: 1,
  interruptions: 2,
  topTags: [{ tag: "deep-work", count: 2 }],
  outcomes: [
    { sessionId: "s1", note: "Shipped export", tags: ["deep-work"], files: ["src/export.ts"], tasks: ["write export"] },
    { sessionId: "s2", note: "", tags: [], files: [], tasks: [] },
  ],
};

describe("ExportService", () => {
  const svc = new ExportService();

  it("exports markdown with narrative and summary", () => {
    const md = svc.export({ rollup, narrative: "I shipped export.", generatedAt: "2026-11-29T00:00:00Z" }, { format: "markdown" });
    expect(md).toContain("# FocusTrail weekly export");
    expect(md).toContain("I shipped export.");
    expect(md).toContain("2h 30m");
    expect(md).toContain("Shipped export");
    expect(md).toContain("src/export.ts");
  });

  it("exports sanitized HTML with escaping", () => {
    const html = svc.export({ rollup: { ...rollup, outcomes: [{ ...rollup.outcomes[0], note: "<script>alert(1)</script>" }] }, narrative: "n" }, { format: "html" });
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("strips files/tasks/notes per privacy toggles", () => {
    const md = svc.export({ rollup, narrative: "n" }, { format: "markdown", privacy: { includeNote: false, includeFiles: false, includeTasks: false } });
    expect(md).not.toContain("Shipped export");
    expect(md).not.toContain("src/export.ts");
    expect(md).not.toContain("write export");
  });

  it("exports a valid PDF-ish document", () => {
    const pdf = svc.export({ rollup, narrative: "n" }, { format: "pdf" });
    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    expect(pdf).toContain("%%EOF");
    expect(pdf).toContain("/Type /Catalog");
  });

  it("throws on unsupported format", () => {
    expect(() => svc.export({ rollup, narrative: "n" }, { format: "docx" as never })).toThrow();
  });
});
