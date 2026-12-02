# Handoff

## Goal

Write the plan and devlog for ChoreSync, then start the React frontend in `frontend/`. See `context/plan.md` in `claude-config`.

## Done

The 10 bug fixes from the test run on 2026-12-02 are done, checked and pushed (commit 45747ee):

- Database down gives 503 (also login and a connection that breaks mid-query). Start with the database down exits with code 1.
- Wrong input gives 400, a body over 100 KB gives 413, an unknown route gives a JSON 404.
- Two admins who leave, or two option deletes, at the same time: fixed with a transaction and a row lock.
- Ids: "5" is accepted, "4abc" is refused (URL ids, `categoryId`, `selectedOptionId`, `quantity`).
- `npm ci` works. `npm audit --omit=dev`: no critical or high left.
- Checks: 127 Jest tests pass. By hand on a scratch database: 90 bad inputs, both races 10 times (0 failures), database down and back.

## Open

1. The README has no screenshot, GIF or live link. Add one when the frontend shows something. Until then, a capture of REST Client requests and `npm test` works.
2. `npm audit` still shows 2 moderate (`uuid` inside `sequelize`). The offered fix downgrades Sequelize to v3, so it is left.

Left out on purpose: the join deadlock (a rare 500), no database time limit, and the to-do items in `backend/CLAUDE.md`.
