import { describe, expect, it } from "vitest";
import { CORE_VERSION, createSession } from "./index.js";

describe("core", () => {
  it("exposes a version", () => {
    expect(CORE_VERSION).toBe("0.2.0");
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
