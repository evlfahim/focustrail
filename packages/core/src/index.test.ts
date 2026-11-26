import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { CORE_VERSION, createSession } from "./index.js";

const pkg = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "package.json"), "utf8"));

describe("core", () => {
  it("exposes a version", () => {
    expect(CORE_VERSION).toBe(pkg.version);
  });

  it("creates an empty session", () => {
    const s = createSession("abc", "2025-01-01T09:00:00.000Z");
    expect(s.id).toBe("abc");
    expect(s.endedAt).toBeNull();
    expect(s.durationMinutes).toBe(0);
    expect(s.tags).toEqual([]);
    expect(s.status).toBe("active");
  });
});
