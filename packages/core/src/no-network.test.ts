import { describe, it, expect } from "vitest";

describe("local-first guarantee", () => {
  it("core modules do not import network modules", async () => {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const srcDir = path.dirname(new URL(import.meta.url).pathname);
    const files = (await fs.readdir(srcDir)).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
    const forbidden = /node:(http|https|net|tls|dgram|dns)|\bfetch\s*\(|XMLHttpRequest|WebSocket|axios|node-fetch/;
    for (const f of files) {
      const content = await fs.readFile(path.join(srcDir, f), "utf8");
      expect(content, `${f} must not contain network calls`).not.toMatch(forbidden);
    }
  });

  it("browser entry has no node imports", async () => {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const browser = await fs.readFile(path.join(path.dirname(new URL(import.meta.url).pathname), "browser.ts"), "utf8");
    expect(browser).not.toMatch(/node:/);
  });
});
