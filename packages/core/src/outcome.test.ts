import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JsonStorageAdapter } from "./storage.js";
import { SessionService } from "./service.js";
import { OutcomeService, OutcomeError } from "./outcome.js";

const t0 = "2026-11-26T10:00:00.000Z";
const t1 = "2026-11-26T10:30:00.000Z";

describe("OutcomeService", () => {
  let dir: string;
  let storage: JsonStorageAdapter;
  let svc: SessionService;
  let outcomes: OutcomeService;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "focus-trail-outcome-"));
    storage = new JsonStorageAdapter(join(dir, "data.json"));
    svc = new SessionService(storage);
    outcomes = new OutcomeService(storage);
    await svc.start("s1", t0);
    await svc.complete("s1", t1);
  });

  afterEach(async () => {
    await storage.close();
    await rm(dir, { recursive: true, force: true });
  });

  it("captures an outcome for a completed session", async () => {
    const o = await outcomes.add("s1", "o1", t1, {
      note: "shipped the feature",
      tags: ["deep-work", "deep-work", "  "],
      files: ["src/a.ts"],
      tasks: ["write tests"],
    });
    expect(o.note).toBe("shipped the feature");
    expect(o.tags).toEqual(["deep-work"]);
    expect(o.privacy.includeNote).toBe(true);
    expect(o.privacy.includeFiles).toBe(false);
    const session = await svc.get("s1");
    expect(session?.outcomeId).toBe("o1");
  });

  it("rejects outcome for non-completed session", async () => {
    await svc.start("s2", t0);
    await expect(outcomes.add("s2", "o2", t1, { note: "x" })).rejects.toThrow(OutcomeError);
  });

  it("rejects unknown session", async () => {
    await expect(outcomes.add("nope", "o3", t1, {})).rejects.toThrow(/not found/);
  });

  it("updates privacy toggles and sanitizes", async () => {
    const o = await outcomes.add("s1", "o1", t1, {
      note: "did work",
      files: ["a.ts"],
      tasks: ["task1"],
      privacy: { includeFiles: true },
    });
    expect(o.privacy.includeFiles).toBe(true);
    const updated = await outcomes.update("o1", { privacy: { includeNote: false } });
    expect(updated.privacy.includeNote).toBe(false);
    expect(updated.privacy.includeFiles).toBe(true);
    const sanitized = outcomes.sanitize(updated);
    expect(sanitized.note).toBe("");
    expect(sanitized.files).toEqual(["a.ts"]);
    expect(sanitized.tasks).toEqual(["task1"]);
  });

  it("deletes outcome and clears session link", async () => {
    await outcomes.add("s1", "o1", t1, { note: "x" });
    await outcomes.delete("o1");
    expect(await outcomes.get("o1")).toBeNull();
    const session = await svc.get("s1");
    expect(session?.outcomeId).toBeNull();
  });

  it("lists outcomes for a session", async () => {
    await outcomes.add("s1", "o1", t1, { note: "a" });
    const list = await outcomes.listForSession("s1");
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe("o1");
  });
});
