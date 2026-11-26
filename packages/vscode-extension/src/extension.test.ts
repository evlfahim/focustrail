import { describe, expect, it } from "vitest";
import { activate, deactivate } from "./extension.js";

describe("vscode-extension", () => {
  it("activates and deactivates", () => {
    expect(() => activate()).not.toThrow();
    expect(() => deactivate()).not.toThrow();
  });
});
