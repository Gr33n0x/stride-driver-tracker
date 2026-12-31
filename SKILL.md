---
name: stride-code-audit
description: Review, debug or change code in the Stride PWA (Grab income and cost tracker). Use for bug checks, audits, or edits to its HTML, JavaScript, service worker or backup code, even if the user only says "check Stride".
---

# Stride code audit

## Project facts
- Vanilla JavaScript PWA with no build step. UI text is in Malay, with a BM/EN toggle.
- Data is in localStorage under keys starting with `stride_`. Receipt images are in IndexedDB (`stride-receipts`) and are not in any backup.
- Backups: Google Drive (`google-drive.js`, hidden app folder) and JSON export/import (`script.js`).
- Service worker: `sw.js`, with cache name `stride-vNN`.

## Before changing anything
1. Work from the latest files the user provides. Ask if they may be outdated.
2. Read the actual function before reporting a bug. Some known issues are already fixed (for example, dates use `localDateStr()`).

## Audit order
1. Data loss: import, restore, delete, and saving over existing data.
2. Wrong money totals: double counting, negative values, weekly and daily overlap.
3. Dates: local time, never `toISOString()` for a calendar date.
4. Offline: every loaded script is listed in `APP_SHELL` in `sw.js`.
5. Safety: user text is passed through `esc()` before going into `innerHTML`.

## Report format
For each issue give: file and function, how to reproduce it, the effect, and the smallest fix. Say clearly what was tested and what was only read.

## When editing
- Change only what was asked. No new frameworks or libraries without asking.
- Never remove or rename a `stride_` key without a migration.
- Increase the cache number in `sw.js` after changing app files.
- Run `node --check` on changed JavaScript, if available.
- Remind the user to export a backup before deploying.
