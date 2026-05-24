---
name: run-app
description: Launch, screenshot, and interact with the Cold Call Manager Electron app. Use when asked to start the app, take a screenshot, test a feature, or verify a UI change.
---

Cold Call Manager is an Electron app with a single-window UI (Firmen / Anrufe / Einstellungen tabs). For agent use, drive it via the Playwright REPL at `.claude/skills/run-app/driver.mjs`.

## Critical: ELECTRON_RUN_AS_NODE

Claude Code sets `ELECTRON_RUN_AS_NODE=1` in its environment, which makes Electron run as plain Node.js with no app context. Always unset it before launching:

```bash
env -u ELECTRON_RUN_AS_NODE npm start    # human use
```

Or in the driver (already handled): `delete env.ELECTRON_RUN_AS_NODE`

## Prerequisites

The repo is at `/home/paul/cold-call-app`. The following are already installed:
- `node_modules/` (run `npm install` if missing)
- System: libgtk-3-0t64, libasound2t64, libatk-bridge2.0-0t64, libgbm1, libnss3

## Run (agent path)

```bash
cd /home/paul/cold-call-app
node .claude/skills/run-app/driver.mjs
```

Commands: `launch`, `ss [name]`, `click <css>`, `click-text <text>`, `fill <css> <value>`, `type <text>`, `press <key>`, `wait <css>`, `eval <js>`, `text [css]`, `windows`, `quit`, `help`

Screenshots land in `/tmp/shots/`.

## Run (human path)

```bash
cd /home/paul/cold-call-app && npm start
```

## Gotchas

- **`ELECTRON_RUN_AS_NODE=1`** — Claude Code sets this, which breaks Electron. Always `env -u ELECTRON_RUN_AS_NODE` or `delete env.ELECTRON_RUN_AS_NODE` in Playwright env.
- **`--no-sandbox` flag doesn't work** on this Electron binary — omit it. Sandbox works fine here (X server :0 is available).
- **DB persists between runs** — stored in `~/.config/cold-call-manager/cold-calls.db`. Clear it if you need a fresh state.
- **require('electron')** would normally return the npm package path if `node_modules/electron` is present — Electron intercepts this correctly only when `ELECTRON_RUN_AS_NODE` is not set.
