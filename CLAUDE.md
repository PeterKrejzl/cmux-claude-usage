# cmux-claude-usage

Claude plan limits in the cmux sidebar. A cmux automation runs `collector/collect.sh`
every 5 minutes; it parses `claude -p "/usage"` and calls `cmux claude-usage set <json>`.

## Commands
- Test: `npm test` (node 24+)
- Build and load into cmux: `cmux ext dev --once --json`. Needs `bun` on PATH;
  without it, the old `dist/main.js` loads silently.
- Release: set the version in `cmux-app.json`, `package.json`, `src/model.ts` and the README's clone
  line (tests compare them), rebuild, then `cmux ext pack`. Push and release together: the README installs the tag.

## Keep true
- Never read, store or pass on credentials. Only limit names, percentages and reset times
  reach the extension.
- `storage:local` stays the only permission. Ask before adding another: users see it at install.
- Users need nothing beyond macOS, cmux and Claude Code, so the collector uses bash and
  `osascript`, not node, python or jq.
- Commit `dist/main.js` with every `src/` change: cmux doesn't build installed extensions.
- This repo is meant to be public: no personal paths, emails or real `/usage` output in fixtures.

## Learned the hard way
- `/usage` finds no login unless `USER` is set, and occasionally returns no limits. Hence the retry.
- `cmux agent accounts --usage` can be stale by 40+ minutes. Don't switch to it.
- `ProgressView` ignores colour in the sidebar, so the bar is drawn from segments.
- At the top or middle of the sidebar, cmux 2.0.0 holds the layout while a real pointer is over it, so
  an opened section overlaps the rows below. Simulated clicks don't show it. Hence `bottom`.
- Two installed copies (`local/` and GitHub) share the `claude-usage` command and block all readings.
- `setup.sh` copies the collector to `~/.local/share/cmux-claude-usage`. Rerun it after
  changing `collector/`, or the automation keeps running the old copy.
