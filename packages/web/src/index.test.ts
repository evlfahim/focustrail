import { describe, expect, it } from "vitest";
import { dashboardTitle } from "./index.js";

describe("web", () => {
  it("renders a title", () => {
    expect(dashboardTitle()).toContain("FocusTrail");
  });
});
