import type { WeeklyRollup } from "./schema.js";

export interface ExportPrivacy {
  includeNote: boolean;
  includeFiles: boolean;
  includeTasks: boolean;
}

export interface ExportOptions {
  format: "html" | "markdown" | "pdf";
  privacy?: Partial<ExportPrivacy>;
  title?: string;
}

export interface ExportInput {
  rollup: WeeklyRollup;
  narrative: string;
  generatedAt?: string;
}

function fmtMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function escHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function applyPrivacy(rollup: WeeklyRollup, privacy: ExportPrivacy) {
  return {
    ...rollup,
    outcomes: rollup.outcomes.map((o) => ({
      sessionId: o.sessionId,
      note: privacy.includeNote ? o.note : "",
      tags: [...o.tags],
      files: privacy.includeFiles ? [...o.files] : [],
      tasks: privacy.includeTasks ? [...o.tasks] : [],
    })),
  };
}

function summaryLines(rollup: WeeklyRollup): string[] {
  const lines = [
    `Week: ${rollup.weekStart} to ${rollup.weekEnd}`,
    `Focus time: ${fmtMinutes(rollup.focusMinutes)}`,
    `Sessions: ${rollup.sessionCount} (${rollup.completedCount} completed, ${rollup.cancelledCount} cancelled)`,
    `Interruptions: ${rollup.interruptions}`,
  ];
  if (rollup.topTags.length > 0) lines.push(`Top tags: ${rollup.topTags.map((t) => `${t.tag} (${t.count})`).join(", ")}`);
  return lines;
}

function outcomeLines(rollup: WeeklyRollup): string[] {
  if (rollup.outcomes.length === 0) return ["Outcomes: none recorded"];
  const lines: string[] = ["Outcomes:"];
  for (const o of rollup.outcomes) {
    const parts: string[] = [];
    if (o.note) parts.push(o.note);
    if (o.tasks.length) parts.push(`tasks: ${o.tasks.join("; ")}`);
    if (o.files.length) parts.push(`files: ${o.files.join("; ")}`);
    if (o.tags.length) parts.push(`tags: ${o.tags.join(", ")}`);
    lines.push(`- ${parts.join(" | ") || "(no details)"}`);
  }
  return lines;
}

function markdown(input: ExportInput, privacy: ExportPrivacy, title: string): string {
  const r = applyPrivacy(input.rollup, privacy);
  const lines = [`# ${title}`, "", `Generated: ${input.generatedAt ?? new Date().toISOString()}`, "", "## Summary", ...summaryLines(r).map((l) => `- ${l}`), "", "## What I did", input.narrative, "", ...outcomeLines(r)];
  return lines.join("\n") + "\n";
}

function html(input: ExportInput, privacy: ExportPrivacy, title: string): string {
  const r = applyPrivacy(input.rollup, privacy);
  const summary = summaryLines(r).map((l) => `<li>${escHtml(l)}</li>`).join("\n");
  const outcomes = r.outcomes.length === 0
    ? "<p>Outcomes: none recorded</p>"
    : "<ul>" + r.outcomes.map((o) => {
        const parts: string[] = [];
        if (o.note) parts.push(escHtml(o.note));
        if (o.tasks.length) parts.push(`tasks: ${escHtml(o.tasks.join("; "))}`);
        if (o.files.length) parts.push(`files: ${escHtml(o.files.join("; "))}`);
        if (o.tags.length) parts.push(`tags: ${escHtml(o.tags.join(", "))}`);
        return `<li>${parts.join(" | ") || "(no details)"}</li>`;
      }).join("\n") + "</ul>";
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>${escHtml(title)}</title></head>
<body>
<h1>${escHtml(title)}</h1>
<p>Generated: ${escHtml(input.generatedAt ?? new Date().toISOString())}</p>
<h2>Summary</h2>
<ul>
${summary}
</ul>
<h2>What I did</h2>
<p>${escHtml(input.narrative)}</p>
<h2>Outcomes</h2>
${outcomes}
</body>
</html>
`;
}

function pdfEscape(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

/** Transliterate to ASCII for the Type1 Helvetica font (documented limitation). */
function toAscii(s: string): string {
  return [...s.normalize("NFD")]
    .map((ch) => {
      if (ch.charCodeAt(0) < 128) return ch;
      if (ch >= "\u0300" && ch <= "\u036f") return ""; // strip combining marks
      return "?";
    })
    .join("");
}

function pdf(input: ExportInput, privacy: ExportPrivacy, title: string): string {
  const r = applyPrivacy(input.rollup, privacy);
  const rawLines = [title, `Generated: ${input.generatedAt ?? new Date().toISOString()}`, "", "Summary", ...summaryLines(r), "", "What I did", ...input.narrative.split(/\r?\n/), "", ...outcomeLines(r)];
  const lines = rawLines.map((l) => toAscii(l));
  const contentLines: string[] = [];
  let y = 780;
  for (const line of lines) {
    const text = line.length > 95 ? line.slice(0, 92) + "..." : line;
    contentLines.push(`BT /F1 12 Tf 50 ${y} Td (${pdfEscape(text)}) Tj ET`);
    y -= 18;
    if (y < 60) break;
  }
  const stream = contentLines.join("\n");
  const enc = new TextEncoder();
  const objects: string[] = [];
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = "<< /Type /Pages /Kids [3 0 R] /Count 1 >>";
  objects[3] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>";
  objects[4] = `<< /Length ${enc.encode(stream).length} >>\nstream\n${stream}\nendstream`;
  objects[5] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";

  // Build the document as UTF-8 bytes so offsets/lengths are byte-accurate.
  const parts: Uint8Array[] = [];
  let offset = 0;
  const push = (s: string) => {
    const b = enc.encode(s);
    parts.push(b);
    offset += b.length;
  };
  const offsets: number[] = [];
  push("%PDF-1.4\n");
  for (let i = 1; i <= 5; i++) {
    offsets[i] = offset;
    push(`${i} 0 obj\n${objects[i]}\nendobj\n`);
  }
  const xrefStart = offset;
  push(`xref\n0 6\n0000000000 65535 f \n`);
  for (let i = 1; i <= 5; i++) push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) { out.set(p, pos); pos += p.length; }
  return new TextDecoder().decode(out);
}

/** Shareable export: sanitized HTML/Markdown/PDF with privacy toggles. */
export class ExportService {
  export(input: ExportInput, options: ExportOptions): string {
    const privacy: ExportPrivacy = {
      includeNote: options.privacy?.includeNote ?? true,
      includeFiles: options.privacy?.includeFiles ?? true,
      includeTasks: options.privacy?.includeTasks ?? true,
    };
    const title = options.title ?? `FocusTrail weekly export — ${input.rollup.weekStart}`;
    switch (options.format) {
      case "html": return html(input, privacy, title);
      case "markdown": return markdown(input, privacy, title);
      case "pdf": return pdf(input, privacy, title);
      default: throw new Error(`unsupported export format: ${options.format}`);
    }
  }
}
