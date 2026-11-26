# FocusTrail

> A local-first Pomodoro recorder that turns focus logs into a shareable weekly narrative of outcomes (what you did, not just minutes), with a thin VS Code extension and web dashboard over a shared core.

Task: FocusTrail: local-first focus session recorder that turns Pomodoro logs into a shareable weekly narrative with auto-generated "what I did" summaries; better than timers by showing outcomes, not just minutes. #productivity #vscode #web _(idea from Jarvis)_

## Why it is better than what exists
- Timers that only count minutes (openpomodoro-cli, tomatoes) — FocusTrail reports outcomes and weekly narratives
- PomodoroLogger's app/title tracking — FocusTrail adds privacy controls, outcome capture, and shareable summaries
- Tomatoes' social/challenge focus — FocusTrail stays local-first and personal
- Flutter/GNOME-only trackers — FocusTrail runs in VS Code and the browser

## Features
- Local-first Pomodoro timer with start/pause/complete/cancel and tags
- Outcome capture per session (note, tags, files/tasks touched)
- Weekly rollup: focus time, outcomes, top tags, interruption/context stats
- Auto-generated 'what I did' narrative (deterministic templates + optional local LLM hook)
- Shareable weekly export: sanitized HTML/Markdown/PDF with privacy toggles
- Web dashboard: weekly narrative, heatmap, outcome list, export
- VS Code extension: commands, status bar, tree view, thin wrapper over core
- Privacy: no network calls, local storage, export/delete controls

## Stack
TypeScript/Node (pnpm workspace): packages/core (timer, storage, rollup, narrative), packages/web (local web dashboard), packages/vscode-extension (thin UI); vitest for tests; SQLite/JSON local storage; no paid services

## Becoming a plugin
VS Code extension in packages/vscode-extension; all logic lives in packages/core so the same core can be reused by the web app and future plugins

## Steps
- [x] 1. Scaffold pnpm workspace (packages/core, packages/web, packages/vscode-extension) with TypeScript, vitest, lint; run `pnpm test`
- [x] 2. Define session/outcome/weekly-rollup schema and local storage adapter (JSON/SQLite); add schema tests
- [x] 3. Implement Pomodoro state machine in core (start/pause/complete/cancel); add unit tests
- [x] 4. Implement session logging from VS Code commands and web UI; persist locally; verify with `pnpm test`
- [x] 5. Add outcome capture (note, tags, files/tasks) with privacy toggles; add tests
- [x] 6. Implement weekly rollup generator (ISO week grouping, focus minutes, top tags, outcomes); add tests
- [x] 7. Implement deterministic narrative generator ('what I did' summary) with optional local-LLM hook; add tests
- [x] 8. Build local web dashboard showing weekly narrative, heatmap, and outcome list; verify in browser
- [x] 9. Add shareable export (sanitized HTML/Markdown/PDF) with privacy toggles; add export tests
- [x] 10. Implement VS Code extension (commands, status bar, tree view) as a thin wrapper over core; verify with `pnpm --filter vscode-extension test`
- [x] 11. Add privacy/local-first guarantees: no network calls, export/delete data, settings; verify with tests
- [x] 12. Add CI, packaging, and README with how to run locally and how to turn the core into a plugin
- [x] 13. Fix PDF export to compute byte lengths/offsets from UTF-8 bytes and handle non-ASCII glyphs (or restrict to ASCII/document limitation), with tests for non-ASCII notes.
- [x] 14. Update README and plugin guide to the real exports (generateNarrative/deterministicNarrative, WeeklyRollupService.rollup), fix the stale 'Step 1 complete' status, and document SessionService id/now arguments.
- [x] 15. Make export privacy toggles explicit in the dashboard (separate export-time toggles) and surface that the narrative is regenerated from sanitized data.
- [x] 16. Align CORE_VERSION with package.json, add LICENSE, and exclude the source map from the vsix.
