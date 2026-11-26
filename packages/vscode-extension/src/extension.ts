import { CORE_VERSION } from "@focus-trail/core";

export function activate(): void {
  console.log(`FocusTrail extension activated (core ${CORE_VERSION})`);
}

export function deactivate(): void {}
