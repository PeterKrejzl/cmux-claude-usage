# cmux-claude-usage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** A compact cmux sidebar section with live Claude plan limits and no credential handling.
**Architecture:** A cmux automation runs `collector/collect.sh` every 5 minutes. It parses `claude -p "/usage"` with macOS's built-in JavaScript (`osascript`) and calls `cmux claude-usage set <json>`. The extension stores and draws the reading.
**Tech Stack:** cmux extension SDK (TypeScript, built with bun), POSIX-style bash, JXA, `node --test`.
**Spec:** `docs/superpowers/specs/2026-12-30-cmux-claude-usage-design.md`

## Global Constraints
- Id `peterkrejzl/cmux-claude-usage` (cmux requires lowercase); CLI name `claude-usage`; cmux `^2.0`; macOS.
- Only scope: `storage:local`. Opening a link needs the broad `actions:run`, so the click is left out of v1.
- Users need no node, bun, python or jq.
- Warning at 75%, danger at 90%, stale after 20 minutes, schedule 5 minutes.
- `USER` must be set for `/usage` to find the login; one retry when limits are absent.

## Review Focus
- `/usage` returns a cost summary instead of limits: send nothing, exit non-zero (Task 1).
- Reset text without a date, without a year, or across New Year: correct epoch (Task 1).
- A limit with no reset text: kept, reset null (Task 1).
- Malformed or hostile JSON to `set`: rejected, last reading kept (Task 2).
- Window past its reset while data is old: "–", not the old number (Task 2).

### Task 1: Collector
Files: `collector/parse.js`, `collector/collect.sh`, `tests/parse.test.js`, `tests/collect.test.js`, `tests/fixtures/`.
Produces: `parseUsage(text: string, now: number) -> {updatedAt, windows: [{id, label, usedPercent, resetsAt: number|null}]} | null` (epoch ms).
- [ ] Failing tests, implement, pass, commit.

### Task 2: Extension
Files: `cmux-app.json`, `catalog.json`, `src/model.ts`, `src/main.ts`, `dist/main.js`, `tests/model.test.ts`.
Produces: `parseReading(json: string) -> Reading` (throws), `rows(reading, now) -> Row[]` with `{id, label, fraction, text, tone}`, `ageText(ms)`; command `set`.
- [ ] Failing tests, implement, pass, `cmux ext dev --once --json` renders, commit.

### Task 3: Setup, uninstall, README, licence
Files: `setup.sh`, `uninstall.sh`, `README.md`, `LICENSE`, `tests/setup.test.js`.
Setup copies the collector to `~/.local/share/cmux-claude-usage`, replaces any earlier automation named `claude-usage`, runs once.
- [ ] Tests with a fake `cmux`, implement, pass, commit.

### Task 4: End-to-end check
- [ ] Install locally, run setup, confirm a scheduled run and a screenshot.
