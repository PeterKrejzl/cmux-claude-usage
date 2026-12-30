# cmux-claude-usage: design

Status: approved 2026-12-30, built locally. Repository: `PeterKrejzl/cmux-claude-usage` (public, not created yet).

## Intent
Show Claude plan limits (5-hour, weekly, weekly per model) in the cmux left sidebar, taking little space. Anyone can install it.

## Goals
- Current percentages and reset times, at a glance.
- Compact: one line per limit.
- No credentials read, stored or passed by this project.

## Non-goals (v1)
Other providers, history or charts, notifications, multiple accounts, Windows/Linux.

## Look
    Claude usage                3m
    5h      ▓▓▓▓░░░░░░  40%  · 2h
    Week    ▓▓▓▓▓▓▓▓░░  80%  · 4d
    Fable   ▓▓▓▓▓▓▓▓▓░  95%  · 4d
- Label, thin bar, percent and time to reset share one line. No buttons.
- Normal colour below 75%, warning from 75%, danger from 90%.
- Age of the data on the header line if cmux allows it, else as a tooltip.
- Dimmed when older than 20 minutes. A window past its reset time shows "–", not the old number.
- Clicking opens https://claude.ai/settings/usage.
- With no data yet: one line, "Run setup, see README".
- Default place: top. In testing, a second app section in the bottom region was not drawn.

## Approaches
1. **Extension + scheduled `claude -p "/usage"` (chosen, pending approval).** Live, no credentials. Needs one setup command.
2. Extension + scheduled `cmux agent accounts --usage`. Structured, but its numbers were 43 minutes old and did not refresh on request.
3. Extension alone with cmux's `usage.meter`. No setup, but it has no Claude data unless Claude runs as a cmux agent chat.
4. Extension calling Anthropic itself. Needs credentials: rejected.

## Parts
- **Extension** (`cmux-app.json`, `catalog.json`, `src/main.ts`, committed `dist/main.js`): the section, and a command `cmux claude-usage set <json>` that validates and stores the last reading. Only permission: `storage:local`. No network.
- **Collector** (`collector/`): runs `claude -p "/usage"`, parses only the limit lines, sends `{updatedAt, windows: [{id, label, usedPercent, resetsAt}]}`. The rest of the output (skills, plugins, activity) is discarded. If nothing parses it sends nothing, so the section goes stale visibly.
- **Setup / uninstall scripts**: copy the collector to a stable folder and create or delete a cmux automation, every 5 minutes. Setup says that this enables cmux's background automation runner.

## Known risks
- `/usage` prints text for people, so a Claude Code update can change it. The parser is tested against saved samples and fails visibly.
- Reset times are printed in local time with a zone name; the collector converts them.
- No Refresh button: no way was found for an extension to start a local job.

## Testing
Parser unit tests on sample outputs; `cmux ext dev --once --json` for rendering; a real scheduled run and a screenshot before release.

## Release
README, MIT licence, screenshot, tagged release. A pull request to the cmux registry is a separate step, asked about first.

## Changes made while building
- No click to open the usage page: it needs `actions:run`, a broad permission. `storage:local` stays the only one.
- Age is shown on hover; cmux gives a section no text of its own in the header.
- The bar is 20 drawn segments (5% steps): cmux's progress bar takes no colour in the sidebar.
- The id is lowercase, `peterkrejzl/cmux-claude-usage`, as cmux requires.
