import { BrowserStorageAdapter } from "./browser-storage.js";
import { WebApp } from "./app.js";

const app = new WebApp({ storage: new BrowserStorageAdapter(localStorage) });

const statusEl = document.getElementById("status")!;
const listEl = document.getElementById("list")!;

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
}

async function handle(action: string): Promise<void> {
  try {
    if (action === "start") {
      await app.start();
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

for (const id of ["start", "pause", "resume", "complete", "cancel", "interrupt"]) {
  document.getElementById(id)!.addEventListener("click", () => void handle(id));
}

void refresh();
