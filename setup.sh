#!/bin/bash
# Keeps the sidebar numbers current: copies the collector to a stable folder and makes a cmux
# automation that runs it every 5 minutes. Run it again to update. uninstall.sh undoes it.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dir="${CLAUDE_USAGE_DIR:-$HOME/.local/share/cmux-claude-usage}"
name="cmux-claude-usage"
fail() { echo "setup: $1" >&2; exit 1; }

cmux_bin="${CMUX_BIN:-${CMUX_TUI_CLI:-$(command -v cmux || true)}}"
[ -x "$cmux_bin" ] || fail "cannot find cmux. Run this in a cmux terminal."
claude_bin="${CLAUDE_BIN:-$(command -v claude || true)}"
[ -x "$claude_bin" ] || fail "cannot find Claude Code (claude) on your PATH."

mkdir -p "$dir"
cp "$here/collector/collect.sh" "$here/collector/parse.js" "$dir/"
chmod +x "$dir/collect.sh"
printf 'CLAUDE_BIN=%q\nCMUX_BIN=%q\n' "$claude_bin" "$cmux_bin" >"$dir/config"

echo "Reading your limits once..."
"$dir/collect.sh" || fail "the first reading failed, so nothing was scheduled."

"$cmux_bin" automation runner install
"$cmux_bin" automation delete "$name" >/dev/null 2>&1 || true
"$cmux_bin" automation create "$name" --every 5m --timeout 1m --catch-up latest --command "$(printf '%q' "$dir/collect.sh")"
echo "Done. The sidebar updates every 5 minutes."
