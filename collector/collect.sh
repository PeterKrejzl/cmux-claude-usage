#!/bin/bash
# Reads your Claude plan limits and hands the percentages and reset times to the cmux extension.
# Claude Code uses its own login; this script never sees it.
set -u
here="$(cd "$(/usr/bin/dirname "$0")" && pwd)"
[ -f "$here/config" ] && . "$here/config" # CLAUDE_BIN and CMUX_BIN, written by setup.sh
CLAUDE_BIN="${CLAUDE_BIN:-claude}"
CMUX_BIN="${CMUX_BIN:-cmux}"
# Without USER, Claude Code does not find its login.
export USER="${USER:-$(/usr/bin/id -un)}"

# cmux runs this with the PATH of whoever installed its runner, so the system folders go first. The
# rest stays: a claude installed with npm needs node.
export PATH="/usr/bin:/bin:/usr/sbin:/sbin:$PATH"

cd "$here" || exit 1 # a folder with no project settings
reading=""
for attempt in 1 2; do
  # /usage makes no model call. Nobody watches this run, so: no tools (--tools ""), no settings, hooks
  # or plugins (--setting-sources ""), no MCP servers (--strict-mcp-config) and no saved session.
  # The text names your skills and servers, so it is piped: arguments show in the process list.
  reading="$("$CLAUDE_BIN" -p "/usage" --tools "" --no-session-persistence --setting-sources "" --strict-mcp-config </dev/null 2>/dev/null |
    /usr/bin/osascript -l JavaScript "$here/parse.js")"
  [ -n "$reading" ] && break
  [ "$attempt" = 1 ] && /bin/sleep "${RETRY_SECONDS:-3}"
done
if [ -z "$reading" ]; then
  echo "claude-usage: Claude Code gave no plan limits. Check that 'claude' is up to date and signed in with a subscription, then run: claude -p /usage" >&2
  exit 1
fi
"$CMUX_BIN" claude-usage set "$reading" >/dev/null || {
  echo "claude-usage: cmux did not take the reading. Is cmux open and the extension installed?" >&2
  exit 1
}
