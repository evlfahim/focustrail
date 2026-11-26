# Changelog

## 0.1.0

Initial release.

- Local-first Pomodoro timer (start / pause / resume / complete / cancel / interrupt) with tags
- Outcome capture per session (note, tags, files/tasks) with privacy toggles
- Weekly rollup: ISO-week focus time, outcomes, top tags, interruption stats
- Deterministic "what I did" narrative generator with optional local-LLM hook
- Shareable export: sanitized HTML / Markdown / PDF with privacy toggles
- Web dashboard: weekly narrative, heatmap, outcome list, export
- VS Code extension: commands, status bar, tree view (thin wrapper over core)
- Privacy: no network calls, local JSON/SQLite storage, export/delete data controls
