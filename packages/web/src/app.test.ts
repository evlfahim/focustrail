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
    const app2 = new WebApp({ storage: new BrowserStorageAdapter(kv), now: () => clock });
    const list = await app2.list();
    expect(list).toHaveLength(1);
  });
});
