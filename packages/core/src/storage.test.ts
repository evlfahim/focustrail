import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createOutcome,
  createSession,
  JsonStorageAdapter,
  SqliteStorageAdapter,
  type StorageAdapter,
} from "./index.js";

function makeSession(id: string) {
  return { ...createSession(id, "2025-01-06T09:00:00.000Z"), status: "completed" as const, durationMinutes: 25, endedAt: "2025-01-06T09:25:00.000Z" };
}

function makeOutcome(id: string, sessionId: string) {
  return createOutcome(id, sessionId, "2025-01-06T09:30:00.000Z", { note: "did stuff", tags: ["deep-work"], tasks: ["task-1"] });
}

describe.each([
  ["json", (dir: string) => new JsonStorageAdapter(join(dir, "data.json"))],
  ["sqlite", (dir: string) => new SqliteStorageAdapter(join(dir, "data.db"))],
])("%s storage adapter", (_name, make) => {
  let dir: string;
  let adapter: StorageAdapter;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "focus-trail-"));
    adapter = make(dir);
  });

  afterEach(async () => {
    await adapter.close();
    await rm(dir, { recursive: true, force: true });
  });

  it("saves and retrieves a session", async () => {
    const s = makeSession("s1");
    await adapter.saveSession(s);
    expect(await adapter.getSession("s1")).toEqual(s);
  });

  it("updates an existing session", async () => {
    await adapter.saveSession(makeSession("s1"));
    const updated = { ...makeSession("s1"), durationMinutes: 50 };
    await adapter.saveSession(updated);
    expect((await adapter.getSession("s1"))?.durationMinutes).toBe(50);
    expect(await adapter.listSessions()).toHaveLength(1);
  });

  it("saves and retrieves an outcome", async () => {
    const o = makeOutcome("o1", "s1");
    await adapter.saveOutcome(o);
    expect(await adapter.getOutcome("o1")).toEqual(o);
  });

  it("deletes a session and its outcomes", async () => {
    await adapter.saveSession(makeSession("s1"));
    await adapter.saveOutcome(makeOutcome("o1", "s1"));
    await adapter.deleteSession("s1");
    expect(await adapter.getSession("s1")).toBeNull();
    expect(await adapter.getOutcome("o1")).toBeNull();
  });

  it("lists sessions and outcomes", async () => {
    await adapter.saveSession(makeSession("s1"));
    await adapter.saveSession(makeSession("s2"));
    await adapter.saveOutcome(makeOutcome("o1", "s1"));
    expect(await adapter.listSessions()).toHaveLength(2);
    expect(await adapter.listOutcomes()).toHaveLength(1);
  });
});
