# Handoff

2026-12-08, desktop. Each point was true when this note was written. Check the state before you act.

## Goal

Start the React frontend in `frontend/`, next to `backend/`.

## Next step

Plan the frontend with Alp before you build it: the stack (Vite + React + React Router), the pages in order (login, create or join a household, tasks and logging, points), and how the token is stored. Wait for his yes, then set up `frontend/` with a login page.

## Done

- Full review of `backend/` and the household rebuild, merged to `main` and pushed. Checked: 144 tests pass 3 runs in a row, and the server starts on `choresync_dev`.
- Households: own accounts, owner + admins + members, invite codes, UTC times with a household time zone, a 24-hour undo. The rules are in [backend/CLAUDE.md](backend/CLAUDE.md) under "Design decisions". Checked by tests.
- The API routes are in the [README](README.md) under "API". Checked against `routes/`.

## Open

- The "Now" part of [PLAN.md](PLAN.md) lists what the frontend must do for the API: send `completedAt` as a full time with a time zone, set the household `timeZone` from the phone, and ask before the owner makes someone an admin.
- Not checked: that the test for a closed household that gets a new code at the same moment fails on the old code.

## Traps

- `choresync_dev` still holds data from before households: `alp@test.com` is in a household with no owner and no invite code. Register a new account to try the new flow, or run the SETUP in `backend/requests/group.http`.
- MySQL 8 refuses the login without `config/mysqlAuth.js` (localhost only). With Docker, the host name changes: see the plan.
- Luxon's `fromISO` accepts `T24:00` and a date alone, so it can't replace the `completedAt` regex.

## Files

- [PLAN.md](PLAN.md), [devlog/README.md](devlog/README.md), [backend/CLAUDE.md](backend/CLAUDE.md), [README.md](README.md)
- API by hand: `backend/requests/*.http`

## Skills

- `grill-plan` to settle the frontend plan, `frontend-design:frontend-design` for the look, `run` to see it in the browser, `test-app` before it is called done.
