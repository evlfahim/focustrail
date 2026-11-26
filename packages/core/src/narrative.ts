import type { WeeklyRollup } from "./schema.js";

export interface NarrativeOptions {
  /** Optional local-LLM hook; receives a prompt and returns a narrative string. */
  llm?: (prompt: string) => Promise<string> | string;
  /** Max outcomes to mention in the deterministic summary. */
  maxOutcomes?: number;
}

export interface Narrative {
  text: string;
  source: "deterministic" | "llm";
  prompt: string;
}

function fmtMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} minute${m === 1 ? "" : "s"}`;
  if (m === 0) return `${h} hour${h === 1 ? "" : "s"}`;
  return `${h}h ${m}m`;
}

/** Build the deterministic prompt describing the week. */
export function buildNarrativePrompt(rollup: WeeklyRollup): string {
  const lines: string[] = [
    `Week ${rollup.weekStart} to ${rollup.weekEnd}`,
    `Focus time: ${fmtMinutes(rollup.focusMinutes)}`,
    `Sessions: ${rollup.sessionCount} (${rollup.completedCount} completed, ${rollup.cancelledCount} cancelled)`,
    `Interruptions: ${rollup.interruptions}`,
  ];
  if (rollup.topTags.length > 0) {
    lines.push(`Top tags: ${rollup.topTags.map((t) => `${t.tag} (${t.count})`).join(", ")}`);
  }
  if (rollup.outcomes.length > 0) {
    lines.push("Outcomes:");
    for (const o of rollup.outcomes) {
      const parts: string[] = [];
      if (o.note) parts.push(o.note);
      if (o.tasks.length) parts.push(`tasks: ${o.tasks.join("; ")}`);
      if (o.files.length) parts.push(`files: ${o.files.join("; ")}`);
      if (o.tags.length) parts.push(`tags: ${o.tags.join(", ")}`);
      lines.push(`- ${parts.join(" | ") || "(no details)"}`);
    }
  } else {
    lines.push("Outcomes: none recorded");
  }
  lines.push("Write a short, first-person 'what I did' summary of this week.");
  return lines.join("\n");
}

/** Deterministic narrative from a weekly rollup. */
export function deterministicNarrative(rollup: WeeklyRollup, maxOutcomes = 5): string {
  const parts: string[] = [];
  if (rollup.completedCount === 0 && rollup.sessionCount === 0) {
    return "No focus sessions recorded this week.";
  }
  parts.push(
    `This week I focused for ${fmtMinutes(rollup.focusMinutes)} across ${rollup.completedCount} completed session${rollup.completedCount === 1 ? "" : "s"}` +
      (rollup.cancelledCount > 0 ? ` (${rollup.cancelledCount} cancelled)` : "") +
      ".",
  );
  if (rollup.interruptions > 0) {
    parts.push(`I was interrupted ${rollup.interruptions} time${rollup.interruptions === 1 ? "" : "s"}.`);
  }
  if (rollup.topTags.length > 0) {
    parts.push(`Top tags: ${rollup.topTags.map((t) => t.tag).join(", ")}.`);
  }
  const outcomes = rollup.outcomes.slice(0, maxOutcomes);
  if (outcomes.length > 0) {
    const notes = outcomes.map((o) => o.note).filter((n) => n.trim().length > 0);
    if (notes.length > 0) {
      parts.push(`What I did: ${notes.join(" ")}`);
    }
    const tasks = outcomes.flatMap((o) => o.tasks);
    if (tasks.length > 0) {
      parts.push(`Tasks: ${tasks.join("; ")}.`);
    }
  } else if (rollup.completedCount > 0) {
    parts.push("No outcome notes recorded for this week.");
  }
  return parts.join(" ");
}

/** Generate a narrative; uses the optional LLM hook if provided, else deterministic. */
export async function generateNarrative(
  rollup: WeeklyRollup,
  options: NarrativeOptions = {},
): Promise<Narrative> {
  const prompt = buildNarrativePrompt(rollup);
  if (options.llm) {
    try {
      const text = await options.llm(prompt);
      if (typeof text === "string" && text.trim().length > 0) {
        return { text: text.trim(), source: "llm", prompt };
      }
    } catch {
      // fall back to deterministic on hook failure
    }
  }
  return { text: deterministicNarrative(rollup, options.maxOutcomes), source: "deterministic", prompt };
}
