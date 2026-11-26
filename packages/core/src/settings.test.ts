import { describe, it, expect, beforeEach } from "vitest";
import { SettingsService, DEFAULT_SETTINGS, type KeyValueStore } from "./settings.js";

function memKV(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k)! : null),
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe("SettingsService", () => {
  let kv: ReturnType<typeof memKV>;
  let svc: SettingsService;
  beforeEach(() => {
    kv = memKV();
    svc = new SettingsService(kv);
  });

  it("returns defaults when empty", async () => {
    expect(await svc.load()).toEqual(DEFAULT_SETTINGS);
  });

  it("saves and loads settings", async () => {
    await svc.save({ includeNote: false, includeFiles: true, includeTasks: false, localOnly: true });
    const loaded = await svc.load();
    expect(loaded.includeNote).toBe(false);
    expect(loaded.includeFiles).toBe(true);
    expect(loaded.includeTasks).toBe(false);
    expect(loaded.localOnly).toBe(true);
  });

  it("updates partial settings", async () => {
    await svc.update({ includeFiles: true });
    const loaded = await svc.load();
    expect(loaded.includeFiles).toBe(true);
    expect(loaded.includeNote).toBe(true);
  });

  it("reset restores defaults", async () => {
    await svc.update({ includeNote: false });
    const r = await svc.reset();
    expect(r).toEqual(DEFAULT_SETTINGS);
    expect(await svc.load()).toEqual(DEFAULT_SETTINGS);
  });

  it("tolerates corrupted stored JSON", async () => {
    kv.setItem("focus-trail:settings", "{not json");
    expect(await svc.load()).toEqual(DEFAULT_SETTINGS);
  });
});
