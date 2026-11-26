import { CORE_VERSION } from "@focus-trail/core";

export function dashboardTitle(): string {
  return `FocusTrail dashboard (core ${CORE_VERSION})`;
}

export { BrowserStorageAdapter } from "./browser-storage.js";
export { WebApp } from "./app.js";
