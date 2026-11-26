import { BrowserStorageAdapter } from "./browser-storage.js";
import { WebApp } from "./app.js";

const app = new WebApp({ storage: new BrowserStorageAdapter(localStorage), settingsKv: localStorage });

const statusEl = document.getElementById("status")!;
const listEl = document.getElementById("list")!;
const outcomesEl = document.getElementById("outcomes")!;
const narrativeEl = document.getElementById("narrative")!;
const rollupSummaryEl = document.getElementById("rollup-summary")!;
const heatmapEl = document.getElementById("heatmap")!;
const noteEl = document.getElementById("outcome-note") as HTMLTextAreaElement;
const tagsEl = document.getElementById("outcome-tags") as HTMLInputElement;
const filesEl = document.getElementById("outcome-files") as HTMLInputElement;
const tasksEl = document.getElementById("outcome-tasks") as HTMLInputElement;
const incNoteEl = document.getElementById("inc-note") as HTMLInputElement;
const incFilesEl = document.getElementById("inc-files") as HTMLInputElement;
const incTasksEl = document.getElementById("inc-tasks") as HTMLInputElement;
const expNoteEl = document.getElementById("exp-note") as HTMLInputElement;
const expFilesEl = document.getElementById("exp-files") as HTMLInputElement;
const expTasksEl = document.getElementById("exp-tasks") as HTMLInputElement;
const setNoteEl = document.getElementById("set-note") as HTMLInputElement;
const setFilesEl = document.getElementById("set-files") as HTMLInputElement;
const setTasksEl = document.getElementById("set-tasks") as HTMLInputElement;

function splitList(s: string): string[] {
  return s.split(",").map((x) => x.trim()).filter(Boolean);
}

function heatClass(minutes: number): string {
  if (minutes <= 0) return "heat-0";
  if (minutes < 30) return "heat-1";
  if (minutes < 60) return "heat-2";
  if (minutes < 120) return "heat-3";
  return "heat-4";
}

async function refresh(): Promise<void> {
  const active = await app.active();
  statusEl.textContent = active
    ? `Active: ${active.id} (${active.status}) — ${active.durationMinutes} min, ${active.interruptions} interruptions`
    : "No active session";

  const rollup = await app.weekly();
  const narrative = await app.narrative();
  narrativeEl.textContent = narrative.text;
  rollupSummaryEl.textContent =
    `${rollup.weekStart} → ${rollup.weekEnd} · ${rollup.focusMinutes} min · ${rollup.completedCount}/${rollup.sessionCount} completed · ${rollup.interruptions} interruptions` +
    (rollup.topTags.length ? ` · tags: ${rollup.topTags.map((t) => `${t.tag} (${t.count})`).join(", ")}` : "");

  const days = await app.weekDays();
  heatmapEl.innerHTML = "";
  for (const d of days) {
    const cell = document.createElement("div");
    cell.className = `day ${heatClass(d.minutes)}`;
    const label = new Date(d.date + "T00:00:00Z").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
    cell.innerHTML = `<div class="min">${d.minutes}m</div><div class="d">${label}</div>`;
    cell.title = `${d.sessions} session${d.sessions === 1 ? "" : "s"}`;
    heatmapEl.appendChild(cell);
  }

  const sessions = await app.list();
  listEl.innerHTML = "";
  for (const s of sessions.slice().reverse()) {
    const li = document.createElement("li");
    li.textContent = `${s.startedAt} — ${s.status} — ${s.durationMinutes} min — ${s.tags.join(", ") || "no tags"}`;
    listEl.appendChild(li);
  }
  const outcomes = await app.listOutcomes();
  outcomesEl.innerHTML = "";
  for (const o of outcomes.slice().reverse()) {
    const li = document.createElement("li");
    li.textContent = `${o.createdAt} — ${o.note || "(no note)"} — tags: ${o.tags.join(", ") || "none"}`;
    outcomesEl.appendChild(li);
  }
}

async function handle(action: string): Promise<void> {
  try {
    if (action === "start") {
      await app.start();
    } else if (action === "capture") {
      const sessions = await app.list();
      const completed = sessions.filter((s) => s.status === "completed" && !s.outcomeId).pop();
      if (!completed) {
        statusEl.textContent = "No completed session awaiting an outcome";
        return;
      }
      await app.captureOutcome(completed.id, {
        note: noteEl.value,
        tags: splitList(tagsEl.value),
        files: splitList(filesEl.value),
        tasks: splitList(tasksEl.value),
        privacy: {
          includeNote: incNoteEl.checked,
          includeFiles: incFilesEl.checked,
          includeTasks: incTasksEl.checked,
        },
      });
      noteEl.value = ""; tagsEl.value = ""; filesEl.value = ""; tasksEl.value = "";
    } else {
      const active = await app.active();
      if (!active) {
        statusEl.textContent = "No active session";
        return;
      }
      if (action === "pause") await app.pause(active.id);
      else if (action === "resume") await app.resume(active.id);
      else if (action === "complete") await app.complete(active.id);
      else if (action === "cancel") await app.cancel(active.id);
      else if (action === "interrupt") await app.interrupt(active.id);
    }
    await refresh();
  } catch (err) {
    statusEl.textContent = `Error: ${(err as Error).message}`;
  }
}

function download(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

async function doExport(format: "html" | "markdown" | "pdf"): Promise<void> {
  const privacy = { includeNote: expNoteEl.checked, includeFiles: expFilesEl.checked, includeTasks: expTasksEl.checked };
  const content = await app.export(format, privacy);
  const ext = format === "markdown" ? "md" : format;
  const mime = format === "html" ? "text/html" : format === "pdf" ? "application/pdf" : "text/markdown";
  download(`focustrail-week.${ext}`, content, mime);
}

async function refreshSettings(): Promise<void> {
  const s = await app.loadSettings();
  setNoteEl.checked = s.includeNote;
  setFilesEl.checked = s.includeFiles;
  setTasksEl.checked = s.includeTasks;
}

document.getElementById("save-settings")!.addEventListener("click", async () => {
  await app.updateSettings({ includeNote: setNoteEl.checked, includeFiles: setFilesEl.checked, includeTasks: setTasksEl.checked });
  statusEl.textContent = "Settings saved";
});

document.getElementById("export-backup")!.addEventListener("click", async () => {
  const backup = await app.exportAll();
  download("focustrail-backup.json", backup, "application/json");
});

document.getElementById("delete-all")!.addEventListener("click", async () => {
  if (!confirm("Delete ALL FocusTrail data? This cannot be undone.")) return;
  await app.deleteAll();
  await refresh();
});

for (const id of ["start", "pause", "resume", "complete", "cancel", "interrupt", "capture"]) {
  document.getElementById(id)!.addEventListener("click", () => void handle(id));
}

document.getElementById("export-html")!.addEventListener("click", () => void doExport("html"));
document.getElementById("export-md")!.addEventListener("click", () => void doExport("markdown"));
document.getElementById("export-pdf")!.addEventListener("click", () => void doExport("pdf"));

void refresh();
void refreshSettings();
