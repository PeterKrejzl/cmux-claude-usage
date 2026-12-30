#!/bin/bash
# Reads your Claude plan limits and hands the percentages and reset times to the cmux extension.
# Claude Code uses its own login; this script never sees it.
set -u
here="$(cd "$(dirname "$0")" && pwd)"
[ -f "$here/config" ] && . "$here/config" # CLAUDE_BIN and CMUX_BIN, written by setup.sh
CLAUDE_BIN="${CLAUDE_BIN:-claude}"
CMUX_BIN="${CMUX_BIN:-cmux}"
# Without USER, Claude Code does not find its login.
export USER="${USER:-$(id -un)}"

cd "$here" || exit 1 # a folder with no project settings
reading=""
for attempt in 1 2; do
  # No settings, hooks or MCP servers: only the numbers. /usage makes no model call.
  text="$("$CLAUDE_BIN" -p "/usage" --no-session-persistence --setting-sources "" --strict-mcp-config </dev/null 2>/dev/null)"
  reading="$(/usr/bin/osascript -l JavaScript "$here/parse.js" "$text")"
  [ -n "$reading" ] && break
  [ "$attempt" = 1 ] && sleep "${RETRY_SECONDS:-3}"
done
if [ -z "$reading" ]; then
  echo "claude-usage: Claude Code gave no plan limits. Check that 'claude' is signed in with a subscription, then run: claude -p /usage" >&2
  exit 1
fi
"$CMUX_BIN" claude-usage set "$reading" >/dev/null || {
  echo "claude-usage: cmux did not take the reading. Is cmux open and the extension installed?" >&2
  exit 1
}
