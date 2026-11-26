import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JsonStorageAdapter } from "./storage.js";
import { SessionService } from "./service.js";
import { OutcomeService } from "./outcome.js";
import { PrivacyService } from "./privacy.js";

describe("PrivacyService", () => {
  let dir: string;
  let storage: JsonStorageAdapter;
  let privacy: PrivacyService;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "focus-trail-privacy-"));
    storage = new JsonStorageAdapter(join(dir, "data.json"));
    privacy = new PrivacyService(storage);
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("exports all data as JSON backup", async () => {
    const svc = new SessionService(storage);
    const out = new OutcomeService(storage);
    await svc.start("s1", "2026-11-23T09:00:00.000Z", ["deep-work"]);
    await svc.complete("s1", "2026-11-23T09:25:00.000Z");
    await out.add("s1", "o1", "2026-11-23T09:30:00.000Z", { note: "shipped", tasks: ["ship"] });

    const backup = JSON.parse(await privacy.exportAll());
    expect(backup.app).toBe("focus-trail");
    expect(backup.sessions).toHaveLength(1);
    expect(backup.outcomes).toHaveLength(1);
    expect(backup.outcomes[0].note).toBe("shipped");
  });

  it("deletes all sessions and outcomes", async () => {
    const svc = new SessionService(storage);
    const out = new OutcomeService(storage);
    await svc.start("s1", "2026-11-23T09:00:00.000Z");
    await svc.complete("s1", "2026-11-23T09:25:00.000Z");
    await out.add("s1", "o1", "2026-11-23T09:30:00.000Z", { note: "x" });

    const counts = await privacy.deleteAll();
    expect(counts.sessions).toBe(1);
    expect(counts.outcomes).toBe(1);
    expect(await storage.listSessions()).toHaveLength(0);
    expect(await storage.listOutcomes()).toHaveLength(0);
  });
});
