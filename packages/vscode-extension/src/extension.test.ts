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

describe("ExtensionController outcome capture", () => {
  it("captures outcome for completed session", async () => {
    const { JsonStorageAdapter, SessionService, OutcomeService } = await import("@focus-trail/core");
    const { mkdtemp, rm } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const dir = await mkdtemp(join(tmpdir(), "focus-trail-ext-outcome-"));
    try {
      const storage = new JsonStorageAdapter(join(dir, "data.json"));
      const service = new SessionService(storage);
      const out = new OutcomeService(storage);
      const msgs = { info: [] as string[], error: [] as string[] };
      const { ExtensionController } = await import("./controller.js");
      const c = new ExtensionController(
        service,
        { info: (m) => msgs.info.push(m), error: (m) => msgs.error.push(m) },
        () => "2026-11-26T10:30:00.000Z",
        () => "s1",
        out,
      );
      await c.start();
      await c.complete();
      const o = await c.captureOutcome({ note: "did work", tags: ["deep-work"] });
      expect(o?.note).toBe("did work");
      expect(msgs.info.some((m) => m.includes("outcome captured"))).toBe(true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("notifies when no completed session awaits outcome", async () => {
    const { JsonStorageAdapter, SessionService, OutcomeService } = await import("@focus-trail/core");
    const { mkdtemp, rm } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const dir = await mkdtemp(join(tmpdir(), "focus-trail-ext-outcome-"));
    try {
      const storage = new JsonStorageAdapter(join(dir, "data.json"));
      const service = new SessionService(storage);
      const out = new OutcomeService(storage);
      const msgs = { info: [] as string[], error: [] as string[] };
      const { ExtensionController } = await import("./controller.js");
      const c = new ExtensionController(
        service,
        { info: (m) => msgs.info.push(m), error: (m) => msgs.error.push(m) },
        () => "2026-11-26T10:30:00.000Z",
        () => "s1",
        out,
      );
      const o = await c.captureOutcome({ note: "x" });
      expect(o).toBeNull();
      expect(msgs.info.some((m) => m.includes("no completed session"))).toBe(true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("ExtensionController privacy", () => {
  it("exports backup and deletes all data", async () => {
    const { JsonStorageAdapter, SessionService, OutcomeService, PrivacyService } = await import("@focus-trail/core");
    const { mkdtemp, rm } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const dir = await mkdtemp(join(tmpdir(), "focus-trail-ext-privacy-"));
    try {
      const storage = new JsonStorageAdapter(join(dir, "data.json"));
      const service = new SessionService(storage);
      const out = new OutcomeService(storage);
      const privacy = new PrivacyService(storage);
      const msgs = { info: [] as string[], error: [] as string[] };
      const { ExtensionController } = await import("./controller.js");
      const c = new ExtensionController(
        service,
        { info: (m) => msgs.info.push(m), error: (m) => msgs.error.push(m) },
        () => "2026-11-26T10:00:00.000Z",
        () => "s1",
        out,
        privacy,
      );
      await c.start();
      await c.complete();
      const backup = await c.exportBackup();
      expect(backup).toBeTruthy();
      const parsed = JSON.parse(backup!);
      expect(parsed.sessions).toHaveLength(1);

      const counts = await c.deleteAll();
      expect(counts?.sessions).toBe(1);
      expect(await service.list()).toHaveLength(0);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
