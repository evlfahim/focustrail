import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JsonStorageAdapter, SessionService } from "@focus-trail/core";
import { ExtensionController } from "./controller.js";

describe("ExtensionController", () => {
  let dir: string;
  let svc: SessionService;
  let messages: { info: string[]; error: string[] };
  let ctl: ExtensionController;
  let clock = "2026-11-26T10:00:00.000Z";

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "focus-trail-ext-"));
    svc = new SessionService(new JsonStorageAdapter(join(dir, "data.json")));
    messages = { info: [], error: [] };
    ctl = new ExtensionController(
      svc,
      { info: (m) => messages.info.push(m), error: (m) => messages.error.push(m) },
      () => clock,
      () => "ext-id",
    );
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("starts a session and reports", async () => {
    const s = await ctl.start();
    expect(s?.id).toBe("ext-id");
    expect(messages.info.some((m) => m.includes("started"))).toBe(true);
  });

  it("refuses to start a second session", async () => {
    await ctl.start();
    const again = await ctl.start();
    expect(again).toBeNull();
    expect(messages.info.some((m) => m.includes("already"))).toBe(true);
  });

  it("pause/complete flow", async () => {
    await ctl.start();
    clock = "2026-11-26T10:30:00.000Z";
    await ctl.pause();
    clock = "2026-11-26T10:40:00.000Z";
    const c = await ctl.complete();
    expect(c?.status).toBe("completed");
  });

  it("notifies when no active session", async () => {
    const r = await ctl.pause();
    expect(r).toBeNull();
    expect(messages.info.some((m) => m.includes("no active"))).toBe(true);
  });

  it("statusText reflects active session", async () => {
    expect(await ctl.statusText()).toBe("FocusTrail");
    await ctl.start();
    expect(await ctl.statusText()).toContain("active");
  });
});
