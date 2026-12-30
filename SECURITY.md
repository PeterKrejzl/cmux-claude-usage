# Security

## Report a problem

Please report security problems privately: open this repository's **Security** tab on GitHub and
choose **Report a vulnerability**. Please don't open a public issue for them, and leave out anything
private, such as your full `/usage` output.

Fixes go into the latest release only.

## What this project touches

- **The extension** runs in cmux's sandbox. Its one permission is to store the last reading.
- **The collector** is a shell script that runs as you, outside the sandbox, every 5 minutes. It runs
  `claude -p "/usage"` with no tools and passes on only limit names, percentages and reset times.
- Neither reads, stores or passes on credentials. Claude Code uses its own login.
