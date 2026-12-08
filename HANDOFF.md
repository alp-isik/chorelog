# Handoff

2026-12-08, desktop. Each point was true when this note was written. Check the state before you act.

## Goal

Build the frontend page by page, in the order of "Now" in [PLAN.md](PLAN.md).

## Next step

Page 1 of the plan: the points page. Plan it with Alp first.

## Done

- `frontend/`: login, register, log out, a "can't reach ChoreSync" screen, the `/start` page to join or start a household, the tasks page (log, undo, last 7 days), and the admin pages (`/admin`, add and edit a chore). Light and dark mode. A sun/moon toggle for light or dark. Checked: 64 frontend and 152 backend tests pass, lint and Prettier are clean, the build works. Every flow works in Chrome against the real API in dark mode, the admin pages too: as owner (add, edit, options archived when logged, delete for good), as admin (no delete for good) and as member (no "Manage", `/admin` sends you home).
- The plan was reviewed by a fresh agent. The rules for the frontend are in [CLAUDE.md](CLAUDE.md), which is now one file at the repo root for the backend and the frontend.
- The VS Code task "Demo" (Ctrl+Shift+B) starts both and opens the app. Alp has used it.

## Open

- Not checked: the app on a real phone over Wi-Fi. The Windows firewall may block the Vite port 5173.
- Not checked in Chrome, only in tests: the "Earlier" time picker, and Undo on someone else's log as an admin.
- The header fits a 360px wide phone with no room left. A 320px phone, or a longer household name in the header later, will need a smaller logo or a menu.

## Traps

The lasting traps are in [CLAUDE.md](CLAUDE.md) under "Frontend > Traps". For a demo, register a new account: `alp@test.com` is in an old household with no owner. `frontend-step1@test.com` (owner), `frontend-join@test.com` and `demo-member@test.com` ("Sam", admin) are in the test household "Demo Flat", password as in the request files. Demo Flat has 6 demo chores in 2 categories.

## Files

- [PLAN.md](PLAN.md), [devlog/README.md](devlog/README.md), [CLAUDE.md](CLAUDE.md), [README.md](README.md)
- Frontend entry points: `frontend/src/App.jsx` (routes), `frontend/src/api.js`, `frontend/src/auth/AuthProvider.jsx`

## Skills

- `frontend-design:frontend-design` for each new page, `run` to see it in the browser, `test-app` before it is called done.
