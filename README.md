# FocusTrail

**A local-first Pomodoro recorder that turns focus logs into a shareable weekly narrative of outcomes — what you did, not just minutes.**

![FocusTrail desktop dashboard](docs/screenshots/desktop.png)
![FocusTrail mobile dashboard](docs/screenshots/mobile.png)

## Why it's better than the alternatives

| Tool | What it does | What FocusTrail adds |
| --- | --- | --- |
| openpomodoro-cli / tomatoes | Count minutes | Outcomes and a weekly narrative, not just minutes |
| PomodoroLogger | App/title tracking | Privacy controls, outcome capture, shareable sanitized summaries |
| Tomatoes | Social/challenge focus | Stays local-first and personal — no accounts, no network |
| Flutter/GNOME-only trackers | Desktop-only tracking | Runs in VS Code and the browser |

## Features

- Local-first Pomodoro timer: start / pause / resume / complete / cancel / interrupt, with tags
- Outcome capture per session: note, tags, files/tasks touched — with privacy toggles
- Weekly rollup: focus time, outcomes, top tags, interruption stats (ISO weeks)
- Auto-generated "what I did" narrative — deterministic templates plus an optional local-LLM hook
- Shareable export: sanitized HTML / Markdown / PDF with privacy toggles
- Web dashboard: weekly narrative, 7-day heatmap, outcome list, export
- VS Code extension: commands, status bar, tree view — a thin wrapper over the shared core
- Privacy: no network calls, local storage, export/delete data controls

## Install & run

Requirements: Node >= 20, pnpm 9.

```bash
pnpm install
pnpm build
```

**Web dashboard**

```bash
pnpm --filter @focus-trail/web dev
```

Data lives in browser localStorage.

**VS Code extension**

```bash
pnpm --filter focus-trail-vscode build
```

Press F5 in VS Code, or package and install:

```bash
pnpm package:extension
code --install-extension packages/vscode-extension/focus-trail-vscode-<version>.vsix
```

Data lives in the extension's `globalStorageUri` (`focus-trail.json`).

## Tests

```bash
pnpm test        # build all packages, then vitest
pnpm lint
pnpm typecheck
```

## Becoming a plugin

`@focus-trail/core` is UI-agnostic and network-free:

- Node entry: `@focus-trail/core` (JSON storage by default; optional SQLite via `node:sqlite`)
- Browser entry: `@focus-trail/core/browser` (no `node:` imports)
- Key services: `SessionService` (timer state machine + persistence), `OutcomeService` (capture + sanitize), `WeeklyRollupService` (`.rollup(date)`), `generateNarrative` / `deterministicNarrative` (narrative + optional local-LLM hook), `ExportService` (HTML/Markdown/PDF), `SettingsService`, `PrivacyService`

To build a plugin: depend on `@focus-trail/core`, implement (or reuse) a `StorageAdapter`, wire your UI to the services, and keep rendering/IO in your plugin. Core makes no network calls — enforced by tests.

## License

MIT — see [LICENSE](LICENSE).
