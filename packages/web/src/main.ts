import { BrowserStorageAdapter } from "./browser-storage.js";
import { WebApp } from "./app.js";

const app = new WebApp({ storage: new BrowserStorageAdapter(localStorage) });

const statusEl = document.getElementById("status")!;
const listEl = document.getElementById("list")!;
const outcomesEl = document.getElementById("outcomes")!;
const noteEl = document.getElementById("outcome-note") as HTMLTextAreaElement;
const tagsEl = document.getElementById("outcome-tags") as HTMLInputElement;
const filesEl = document.getElementById("outcome-files") as HTMLInputElement;
const tasksEl = document.getElementById("outcome-tasks") as HTMLInputElement;
const incNoteEl = document.getElementById("inc-note") as HTMLInputElement;
const incFilesEl = document.getElementById("inc-files") as HTMLInputElement;
const incTasksEl = document.getElementById("inc-tasks") as HTMLInputElement;

function splitList(s: string): string[] {
  return s.split(",").map((x) => x.trim()).filter(Boolean);
}

async function refresh(): Promise<void> {
  const active = await app.active();
  statusEl.textContent = active
    ? `Active: ${active.id} (${active.status}) — ${active.durationMinutes} min, ${active.interruptions} interruptions`
    : "No active session";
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

for (const id of ["start", "pause", "resume", "complete", "cancel", "interrupt", "capture"]) {
  document.getElementById(id)!.addEventListener("click", () => void handle(id));
}

void refresh();
