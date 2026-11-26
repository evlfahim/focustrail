import { describe, it, expect, beforeEach } from "vitest";
import { BrowserStorageAdapter } from "./browser-storage.js";
import { WebApp } from "./app.js";

function memKV() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

describe("WebApp", () => {
  let kv: ReturnType<typeof memKV>;
  let app: WebApp;
  let clock = "2026-11-26T10:00:00.000Z";

  beforeEach(() => {
    kv = memKV();
    clock = "2026-11-26T10:00:00.000Z";
    app = new WebApp({
      storage: new BrowserStorageAdapter(kv),
      settingsKv: kv,
      now: () => clock,
      newId: () => "test-id",
    });
  });

  it("logs a session end-to-end", async () => {
    const s = await app.start(["deep-work"]);
    expect(s.status).toBe("active");
    clock = "2026-11-26T10:25:00.000Z";
    const c = await app.complete(s.id);
    expect(c.status).toBe("completed");
    expect(c.durationMinutes).toBe(25);
    const list = await app.list();
    expect(list).toHaveLength(1);
  });

  it("pause/resume/interrupt flow", async () => {
    const s = await app.start();
    clock = "2026-11-26T10:10:00.000Z";
    await app.pause(s.id);
    await app.interrupt(s.id);
    clock = "2026-11-26T10:15:00.000Z";
    await app.resume(s.id);
    const active = await app.active();
    expect(active?.id).toBe(s.id);
    expect(active?.interruptions).toBe(1);
  });

  it("persists across adapter instances", async () => {
    await app.start();
    const app2 = new WebApp({ storage: new BrowserStorageAdapter(kv), settingsKv: kv, now: () => clock });
    const list = await app2.list();
    expect(list).toHaveLength(1);
  });
});

describe("WebApp outcome capture", () => {
  it("captures outcome for completed session", async () => {
    const { BrowserStorageAdapter } = await import("./browser-storage.js");
    const { WebApp } = await import("./app.js");
    const store = new Map<string, string>();
    const kv = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    const app = new WebApp({ storage: new BrowserStorageAdapter(kv), settingsKv: kv, now: () => "2026-11-26T10:30:00.000Z", newId: () => "s1" });
    await app.start();
    await app.complete("s1");
    const o = await app.captureOutcome("s1", { note: "did work", tags: ["deep-work"] });
    expect(o.note).toBe("did work");
    const list = await app.listOutcomes();
    expect(list).toHaveLength(1);
  });
});

describe("WebApp dashboard", () => {
  it("weekly rollup + narrative + weekDays", async () => {
    const store = new Map<string, string>();
    const kv = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    let clock = "2026-11-23T09:00:00.000Z"; // Monday
    const app = new WebApp({ storage: new BrowserStorageAdapter(kv), settingsKv: kv, now: () => clock, newId: () => "s1" });
    await app.start(["deep-work"]);
    clock = "2026-11-23T09:25:00.000Z";
    await app.complete("s1");
    await app.captureOutcome("s1", { note: "shipped feature", tags: ["deep-work"], tasks: ["ship"] });

    const rollup = await app.weekly("2026-11-25");
    expect(rollup.weekStart).toBe("2026-11-23");
    expect(rollup.focusMinutes).toBe(25);
    expect(rollup.completedCount).toBe(1);
    expect(rollup.outcomes).toHaveLength(1);

    const narrative = await app.narrative("2026-11-25");
    expect(narrative.source).toBe("deterministic");
    expect(narrative.text).toContain("25 minutes");

    const days = await app.weekDays("2026-11-25");
    expect(days).toHaveLength(7);
    expect(days[0].date).toBe("2026-11-23");
    expect(days[0].minutes).toBe(25);
    expect(days[1].minutes).toBe(0);
  });
});

describe("WebApp export", () => {
  it("exports markdown with privacy toggles", async () => {
    const store = new Map<string, string>();
    const kv = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    let clock = "2026-11-23T09:00:00.000Z";
    const app = new WebApp({ storage: new BrowserStorageAdapter(kv), settingsKv: kv, now: () => clock, newId: () => "s1" });
    await app.start(["deep-work"]);
    clock = "2026-11-23T09:25:00.000Z";
    await app.complete("s1");
    await app.captureOutcome("s1", { note: "shipped feature", tags: ["deep-work"], files: ["src/a.ts"], tasks: ["ship"] });

    const md = await app.export("markdown", { includeFiles: false });
    expect(md).toContain("shipped feature");
    expect(md).not.toContain("src/a.ts");
    expect(md).toContain("ship");

    const html = await app.export("html", { includeNote: false });
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).not.toContain("shipped feature");

    const pdf = await app.export("pdf");
    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
  });

  it("regenerates the narrative from sanitized data", async () => {
    const store = new Map<string, string>();
    const kv = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    let clock = "2026-11-23T09:00:00.000Z";
    const app = new WebApp({ storage: new BrowserStorageAdapter(kv), settingsKv: kv, now: () => clock, newId: () => "s1" });
    await app.start(["deep-work"]);
    clock = "2026-11-23T09:25:00.000Z";
    await app.complete("s1");
    await app.captureOutcome("s1", { note: "shipped feature", tags: ["deep-work"], files: ["src/a.ts"], tasks: ["ship"] });

    const md = await app.export("markdown", { includeNote: false });
    expect(md).not.toContain("shipped feature");
    // narrative section must not leak the note either
    expect(md.toLowerCase()).not.toContain("shipped feature");
  });
});

describe("WebApp privacy/settings", () => {
  it("loads/updates settings and exports/deletes all data", async () => {
    const store = new Map<string, string>();
    const kv = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    let clock = "2026-11-23T09:00:00.000Z";
    const app = new WebApp({ storage: new BrowserStorageAdapter(kv), settingsKv: kv, now: () => clock, newId: () => "s1" });
    await app.start(["deep-work"]);
    clock = "2026-11-23T09:25:00.000Z";
    await app.complete("s1");
    await app.captureOutcome("s1", { note: "shipped", tasks: ["ship"] });

    const s = await app.loadSettings();
    expect(s.localOnly).toBe(true);
    await app.updateSettings({ includeFiles: true });
    expect((await app.loadSettings()).includeFiles).toBe(true);

    const backup = JSON.parse(await app.exportAll());
    expect(backup.sessions).toHaveLength(1);
    expect(backup.outcomes).toHaveLength(1);

    const counts = await app.deleteAll();
    expect(counts.sessions).toBe(1);
    expect(await app.list()).toHaveLength(0);
    expect(await app.listOutcomes()).toHaveLength(0);
  });
});
