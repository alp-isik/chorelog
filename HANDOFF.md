# Handoff

2026-12-08, desktop. Each point was true when this note was written. Check the state before you act.

## Goal

Build the frontend page by page, in the order of "Now" in [PLAN.md](PLAN.md).

## Next step

Page 1 of the plan: tasks. First the backend: a date filter on `GET /api/completions`, so the undo list does not load every log the household ever made. Then the task list, the log form (quantity, option, comment) and undo within 24 hours. Plan the page with Alp first.

## Done

- `frontend/`: login, register, log out, a "can't reach ChoreSync" screen, and the `/start` page to join or start a household. Light and dark mode. Checked: 23 tests pass, lint and Prettier are clean, the build works, and every flow works in Chrome against the real API with Dark Reader on.
- The plan was reviewed by a fresh agent. The rules for the frontend are in [CLAUDE.md](CLAUDE.md), which is now one file at the repo root for the backend and the frontend.
- The VS Code task "Demo" (Ctrl+Shift+B) starts both and opens the app. Alp has used it.

## Open

- Not checked: the app on a real phone over Wi-Fi. The Windows firewall may block the Vite port 5173.
- Not checked: light mode after the dark mode change. Alp's Windows is in dark mode. The light colors did not change.

## Traps

The lasting traps are in [CLAUDE.md](CLAUDE.md) under "Frontend > Traps". For a demo, register a new account: `alp@test.com` is in an old household with no owner. `frontend-step1@test.com` (owner) and `frontend-join@test.com` are in the test household "Demo Flat", password as in the request files.

## Files

- [PLAN.md](PLAN.md), [devlog/README.md](devlog/README.md), [CLAUDE.md](CLAUDE.md), [README.md](README.md)
- Frontend entry points: `frontend/src/App.jsx` (routes), `frontend/src/api.js`, `frontend/src/auth/AuthProvider.jsx`

## Skills

- `frontend-design:frontend-design` for each new page, `run` to see it in the browser, `test-app` before it is called done.
