# FocusTrail

Local-first Pomodoro recorder that turns focus logs into a shareable weekly narrative of outcomes.

## Layout
- `packages/core` — shared logic (timer, storage, rollup, narrative). No UI, no network.
- `packages/web` — local web dashboard (thin UI over core).
- `packages/vscode-extension` — VS Code extension (thin UI over core).

## Requirements
- Node >= 20, pnpm 9

## Commands
- `pnpm install` — install dependencies
- `pnpm build` — build all packages
- `pnpm test` — run all tests (vitest)
- `pnpm lint` — eslint
- `pnpm typecheck` — tsc --noEmit in each package

## Status
Step 1 (workspace scaffold) complete. See SENTRY-PLAN.md for the roadmap.
