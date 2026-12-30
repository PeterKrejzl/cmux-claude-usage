#!/bin/bash
# Removes what setup.sh made. cmux's automation runner stays, as other automations may use it.
set -u
dir="${CLAUDE_USAGE_DIR:-$HOME/.local/share/cmux-claude-usage}"
cmux_bin="${CMUX_BIN:-${CMUX_TUI_CLI:-cmux}}"
"$cmux_bin" automation delete cmux-claude-usage || echo "No automation to delete."
rm -f "$dir/collect.sh" "$dir/parse.js" "$dir/config"
rmdir "$dir" 2>/dev/null || true
echo "Now remove the extension: cmux apps remove --app peterkrejzl/cmux-claude-usage"
echo "To stop cmux's automation runner, if nothing else uses it: cmux automation runner uninstall"
