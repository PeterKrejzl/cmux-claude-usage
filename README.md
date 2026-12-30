# Claude usage for cmux

[![Get it on cmux](https://cmux.com/extensions/badge.svg)](https://cmux.com/extensions/PeterKrejzl/cmux-claude-usage)

![Three limits in the sidebar: normal, amber and red (sample values)](screenshot.png)

Your Claude plan limits in the cmux sidebar, one compact line each: the 5-hour limit, the weekly
limit and any per-model weekly limit, with the time left until each resets.

- Amber from 75%, red from 90%.
- Dimmed when the numbers are more than 20 minutes old. Hover to see their age and the version.
- Click the header to fold the section to one line that keeps the percentages.
- A dash after a limit has reset, until the next reading.

## Install

You need macOS, cmux 2.0 or later, and Claude Code signed in with a Claude subscription.

```sh
cmux apps install github.com/PeterKrejzl/cmux-claude-usage
git clone --depth 1 --branch 1.0.3 https://github.com/PeterKrejzl/cmux-claude-usage
cd cmux-claude-usage && ./setup.sh
```

Run `setup.sh` in a cmux terminal. cmux extensions are sandboxed and cannot read your usage
themselves, so the script:

1. copies two small files to `~/.local/share/cmux-claude-usage`;
2. makes a cmux automation, `cmux-claude-usage`, that runs every 5 minutes;
3. turns on cmux's background automation runner, if it is off.

The section goes to the bottom of the sidebar. You can place it at the top instead, but there cmux
2.0.0 waits for the pointer to leave the sidebar before it makes room for a section you open:

```sh
cmux apps place 'peterkrejzl/cmux-claude-usage#cmux.section/1' --region top
```

## Privacy

This project never reads, stores or passes on credentials. The automation runs
`claude -p "/usage"`, which uses Claude Code's own login and makes no model call, so it does not use
up your limits. Only the limit names, percentages and reset times go to the extension. Its one
permission is to store the last reading on your Mac, and it makes no network calls.

## If it stops updating

```sh
~/.local/share/cmux-claude-usage/collect.sh     # says what is wrong
cmux automation history cmux-claude-usage       # past runs
```

Run `setup.sh` from a normal terminal, not from a build or an agent session: cmux keeps that
terminal's `PATH` for background runs.

The numbers come from text Claude Code prints for people. If an update changes that text, the
section dims instead of showing wrong numbers; please open an issue with the output of
`claude -p "/usage"`, leaving out anything private.

## Uninstall

```sh
./uninstall.sh
cmux apps remove --app peterkrejzl/cmux-claude-usage
```

## Develop

```sh
npm test                 # node 24 or later
cmux ext dev             # needs bun; rebuilds dist/main.js on every save
```

Not affiliated with Anthropic or cmux. MIT licence.
