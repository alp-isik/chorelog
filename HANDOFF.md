# Handoff

2026-12-08, desktop. Each point was true when this note was written. Check the state before you act.

## Goal

Build the frontend page by page, in the order of "Now" in [PLAN.md](PLAN.md).

## Next step

Page 1 of the plan: the "no household" page. Create a household (time zone from the phone) or join one with a code. Add the guard for "logged in, but in no household". After create, join or leave, load the user again with `/auth/me` (the routes return no user).

## Done

- `frontend/` is set up: login, register, a home page that needs login, log out, and a "can't reach ChoreSync" screen. Checked: 17 tests pass, lint and Prettier are clean, the build works, and the flows work in Chrome against the real API.
- The plan was reviewed by a fresh agent. The rules for the frontend are in [CLAUDE.md](CLAUDE.md), which is now one file at the repo root for the backend and the frontend.
- The VS Code task "Demo" (Ctrl+Shift+B) starts both and opens the app. Not tried in VS Code yet.

## Open

- Not checked: the app on a real phone over Wi-Fi. The Windows firewall may block the Vite port 5173.
- Dark mode is open in PLAN.md "Next".

## Traps

The lasting traps are in [CLAUDE.md](CLAUDE.md) under "Frontend > Traps". For a demo, register a new account: `alp@test.com` is in an old household with no owner.

## Files

- [PLAN.md](PLAN.md), [devlog/README.md](devlog/README.md), [CLAUDE.md](CLAUDE.md), [README.md](README.md)
- Frontend entry points: `frontend/src/App.jsx` (routes), `frontend/src/api.js`, `frontend/src/auth/AuthProvider.jsx`

## Skills

- `frontend-design:frontend-design` for each new page, `run` to see it in the browser, `test-app` before it is called done.
