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

describe("PDF export byte accuracy", () => {
  const svc = new ExportService();

  it("produces byte-accurate xref offsets for non-ASCII notes", () => {
    const r = { ...rollup, outcomes: [{ sessionId: "s1", note: "café — emoji 🎉", tags: ["café"], files: ["src/café.ts"], tasks: ["naïve"] }] };
    const pdf = svc.export({ rollup: r, narrative: "café narrative 🎉", generatedAt: "2026-11-29T00:00:00Z" }, { format: "pdf" });
    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    const bytes = new TextEncoder().encode(pdf);
    // xref offsets must point at the object headers
    const xrefPos = pdf.indexOf("xref\n");
    const startxref = Number(pdf.match(/startxref\n(\d+)/)![1]);
    expect(startxref).toBe(new TextEncoder().encode(pdf.slice(0, xrefPos)).length);
    const lines = pdf.slice(xrefPos).split("\n");
    for (let i = 1; i <= 5; i++) {
      const off = Number(lines[2 + i].slice(0, 10));
      const slice = pdf.slice(off, off + 20);
      expect(slice.startsWith(`${i} 0 obj`)).toBe(true);
    }
    // Length of stream object must match actual stream bytes
    const lenMatch = pdf.match(/\/Length (\d+)/);
    expect(lenMatch).not.toBeNull();
    const streamStart = pdf.indexOf("stream\n") + "stream\n".length;
    const streamEnd = pdf.indexOf("\nendstream");
    expect(Number(lenMatch![1])).toBe(new TextEncoder().encode(pdf.slice(streamStart, streamEnd)).length);
    // Non-ASCII must be transliterated (ASCII-only PDF)
    for (const b of bytes) expect(b).toBeLessThan(128);
  });
});
