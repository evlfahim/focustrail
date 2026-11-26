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
All 12 planned steps are complete (see SENTRY-PLAN.md). FocusTrail is local-first: no network calls, JSON/SQLite storage, web dashboard + VS Code extension over a shared core.

## Core schema & storage (step 2)

`packages/core` exports:
- `FocusSession`, `Outcome`, `WeeklyRollup`, `OutcomePrivacy` types and validators (`validateSession`, `validateOutcome`), plus `isoWeekBounds` (ISO Monday–Sunday weeks).
- `StorageAdapter` interface with two implementations:
  - `JsonStorageAdapter` — plain JSON file (default, zero dependencies).
  - `SqliteStorageAdapter` — local SQLite via `node:sqlite` (experimental, Node ≥ 22.5).

Both adapters implement save/get/list/delete for sessions and outcomes; deleting a session also deletes its outcomes. Tests run against both adapters in temp directories.

## Step 4: Session logging

- Core: `SessionService` (`packages/core/src/service.ts`) wraps the pomodoro state machine and a `StorageAdapter`; every mutation persists before returning.
- Web: `BrowserStorageAdapter` (localStorage) + `WebApp` controller (`packages/web/src/app.ts`); `index.html` + `src/main.ts` provide the dashboard: timer controls, weekly narrative (deterministic or LLM-hooked), 7-day heatmap, outcome capture form + outcomes list, session list. Run with `pnpm --filter @focus-trail/web dev` (or `build` + `vite preview`).
- VS Code: `ExtensionController` (`packages/vscode-extension/src/controller.ts`) holds command logic (testable without the vscode API); `extension.ts` wires it to commands, status bar, and `JsonStorageAdapter` in `globalStorageUri`. Commands: `focus-trail.start|pause|resume|complete|cancel|interrupt|captureOutcome|refresh`. Status bar item shows active session state; a `focusTrail.sessions` tree view (activity bar) lists sessions newest-first with nested outcomes, refreshed on every command.

## SessionService API

`SessionService` (`packages/core/src/service.ts`) requires an explicit `id` and `now` on every mutating call — there are no defaults, so callers (web, VS Code, plugins) must supply them:

- `start(id, now, tags?)` — create + persist a new session (`now` is an ISO string; `id` is caller-chosen, e.g. a UUID).
- `pause(id, now)` / `resume(id, now)` / `complete(id, now)` / `cancel(id, now)` — transition an existing session; throws if `id` is unknown.
- `interrupt(id)` — record an interruption (no `now` argument).
- `get(id)` / `list()` / `active()` — read helpers.

`now` is used for timestamps and duration math; pass the same clock source you use elsewhere (e.g. `new Date().toISOString()`).

## Step 5: Outcome capture

- Core: `OutcomeService` (`packages/core/src/outcome.ts`) — `add` (only for completed sessions; normalizes/dedupes tags/files/tasks, merges privacy toggles with defaults, validates, links `session.outcomeId`), `update`, `get`, `list`, `listForSession`, `delete` (clears the session link), and `sanitize` (strips note/files/tasks excluded by privacy toggles). Throws `OutcomeError` on invalid input or unknown session.
- Web: `WebApp.captureOutcome` + outcome form in `index.html` (note, tags, files, tasks, include-note/files/tasks checkboxes) and an outcomes list in `main.ts`.
- VS Code: `ExtensionController.captureOutcome` + `focus-trail.captureOutcome` command (prompts for note/tags/files/tasks) wired in `extension.ts`.
- Tests: `packages/core/src/outcome.test.ts` (6 cases), web app test, extension controller tests.

## Step 9: Shareable export

- Core: `ExportService` (`packages/core/src/export.ts`) — exports a weekly rollup + narrative as sanitized HTML (escaped), Markdown, or a minimal valid PDF (Helvetica, no external deps; ASCII-transliterated — non-ASCII glyphs are replaced with '?', a documented limitation). Privacy toggles (`includeNote`/`includeFiles`/`includeTasks`) strip fields before rendering; outcomes already sanitized by the rollup are re-applied defensively.
- Web: `WebApp.export(format, privacy)` + Export section in the dashboard (HTML/Markdown/PDF buttons) that downloads the file; privacy toggles come from the outcome form checkboxes.
- Tests: `packages/core/src/export.test.ts` (5 cases), web app export test.

## Privacy & local-first (step 11)
- No network calls: core source is scanned by tests to forbid `node:http/https/net/tls/dns`, `fetch`, `XMLHttpRequest`, `WebSocket`, `axios`, `node-fetch`. The browser entry (`@focus-trail/core/browser`) contains no `node:` imports.
- Settings: `SettingsService` (core) persists `PrivacySettings` (`includeNote`/`includeFiles`/`includeTasks`/`localOnly`) to a key-value store; web dashboard exposes include-note/files/tasks checkboxes + Save.
- Data control: `PrivacyService` (core) — `exportAll()` produces a JSON backup of sessions + outcomes; `deleteAll()` removes everything. Web: "Export backup (JSON)" and "Delete all data" buttons. VS Code: `focus-trail.exportBackup` and `focus-trail.deleteAll` commands (delete asks for modal confirmation).

## Step 12: CI, packaging, plugin guide

### CI
`.github/workflows/ci.yml` runs on push/PR: install (frozen lockfile) → lint → typecheck → test, then packages the VS Code extension and uploads the `.vsix` as a build artifact.

### Packaging the VS Code extension
- `pnpm --filter focus-trail-vscode build` — typecheck + esbuild bundle (`dist/extension.js`, `vscode` external).
- `pnpm package:extension` (or `pnpm --filter focus-trail-vscode package`) — produces `packages/vscode-extension/focus-trail-vscode-<version>.vsix`. Install locally with `code --install-extension <file>.vsix`.
- The extension is a thin wrapper: all logic lives in `@focus-trail/core`; the bundle inlines core, so the `.vsix` is self-contained.

### Running locally
- Web dashboard: `pnpm install && pnpm --filter @focus-trail/web dev` (or `build` + `vite preview`). Data lives in browser localStorage.
- VS Code extension: `pnpm install && pnpm --filter focus-trail-vscode build`, then press F5 in VS Code (or install the `.vsix`). Data lives in the extension's `globalStorageUri` (`focus-trail.json`).
- Tests: `pnpm test` (builds all packages, then vitest). Lint: `pnpm lint`. Typecheck: `pnpm typecheck`.

### Turning the core into a plugin
`@focus-trail/core` is UI-agnostic and network-free:
- Node entry: `@focus-trail/core` (uses `node:sqlite` optionally; JSON storage by default).
- Browser entry: `@focus-trail/core/browser` (no `node:` imports; safe for web/extension bundles).
- Key services: `SessionService` (timer state machine + persistence), `OutcomeService` (outcome capture + sanitize), `WeeklyRollupService` (ISO-week rollup via `.rollup(date)`), `generateNarrative`/`deterministicNarrative` (deterministic 'what I did' + optional local-LLM hook), `ExportService` (HTML/Markdown/PDF), `SettingsService`, `PrivacyService`.
- To build a new plugin: depend on `@focus-trail/core`, implement a `StorageAdapter` (or reuse `JsonStorageAdapter`/`SqliteStorageAdapter`/`BrowserStorageAdapter`), wire your UI to the services, and keep all rendering/IO in your plugin. No network calls are allowed in core (enforced by tests).

### License
MIT — see [LICENSE](LICENSE).
