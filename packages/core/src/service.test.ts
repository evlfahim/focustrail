import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JsonStorageAdapter } from "./storage.js";
import { SessionService } from "./service.js";

const t0 = "2026-11-26T10:00:00.000Z";
const t1 = "2026-11-26T10:25:00.000Z";
const t2 = "2026-11-26T10:30:00.000Z";

describe("SessionService", () => {
  let dir: string;
  let storage: JsonStorageAdapter;
  let svc: SessionService;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "focus-trail-svc-"));
    storage = new JsonStorageAdapter(join(dir, "data.json"));
    svc = new SessionService(storage);
  });

  afterEach(async () => {
    await storage.close();
    await rm(dir, { recursive: true, force: true });
  });

  it("starts, pauses, resumes, completes and persists", async () => {
    const s = await svc.start("s1", t0, ["deep-work"]);
    expect(s.status).toBe("active");
    expect(s.tags).toEqual(["deep-work"]);

    const p = await svc.pause("s1", t1);
    expect(p.status).toBe("paused");

    const r = await svc.resume("s1", t2);
    expect(r.status).toBe("active");

    const c = await svc.complete("s1", "2026-11-26T10:50:00.000Z");
    expect(c.status).toBe("completed");
    expect(c.durationMinutes).toBe(45);

    const reloaded = await svc.get("s1");
    expect(reloaded?.status).toBe("completed");
    expect(reloaded?.durationMinutes).toBe(45);
  });

  it("tracks active session and interruptions", async () => {
    await svc.start("s1", t0);
    await svc.interrupt("s1");
    const active = await svc.active();
    expect(active?.id).toBe("s1");
    expect(active?.interruptions).toBe(1);
  });

  it("cancels and lists sessions", async () => {
    await svc.start("s1", t0);
    await svc.cancel("s1", t1);
    const list = await svc.list();
    expect(list).toHaveLength(1);
    expect(list[0].status).toBe("cancelled");
  });

  it("throws when session missing", async () => {
    await expect(svc.pause("nope", t1)).rejects.toThrow(/not found/);
  });
});
