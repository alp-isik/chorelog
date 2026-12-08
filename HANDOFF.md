# Handoff

2026-12-08, desktop. Each point was true when this note was written. Check the state before you act.

## Goal

Build the frontend page by page, in the order of "Now" in [PLAN.md](PLAN.md).

## Next step

Page 1 of the plan: the admin page. Add, change and archive chores, their options and categories, bring back archived chores, and delete for good (owner only, the name typed to confirm). Plan it with Alp first. The empty state on the tasks page says "Adding chores comes with the admin page": replace it with a link.

## Done

- `frontend/`: login, register, log out, a "can't reach ChoreSync" screen, the `/start` page to join or start a household, and the tasks page (log, undo, last 7 days). Light and dark mode. Checked: 36 frontend and 152 backend tests pass, lint and Prettier are clean, the build works, and every flow works in Chrome against the real API with Dark Reader on.
- The plan was reviewed by a fresh agent. The rules for the frontend are in [CLAUDE.md](CLAUDE.md), which is now one file at the repo root for the backend and the frontend.
- The VS Code task "Demo" (Ctrl+Shift+B) starts both and opens the app. Alp has used it.

## Open

- Not checked: the app on a real phone over Wi-Fi. The Windows firewall may block the Vite port 5173.
- Not checked in Chrome, only in tests: the "Earlier" time picker, and Undo on someone else's log as an admin.
- Not checked: light mode after the dark mode change. Alp's Windows is in dark mode. The light colors did not change.

## Traps

The lasting traps are in [CLAUDE.md](CLAUDE.md) under "Frontend > Traps". For a demo, register a new account: `alp@test.com` is in an old household with no owner. `frontend-step1@test.com` (owner) and `frontend-join@test.com` are in the test household "Demo Flat", password as in the request files. Demo Flat has 6 demo chores in 2 categories.

## Files

- [PLAN.md](PLAN.md), [devlog/README.md](devlog/README.md), [CLAUDE.md](CLAUDE.md), [README.md](README.md)
- Frontend entry points: `frontend/src/App.jsx` (routes), `frontend/src/api.js`, `frontend/src/auth/AuthProvider.jsx`

## Skills

- `frontend-design:frontend-design` for each new page, `run` to see it in the browser, `test-app` before it is called done.
