# afk run handoff

Review this branch before new work. After the merge, remove this file and the "First: review the `afk` branch" line in `PLAN.md`.

Run: desktop (MWAI-GAME-COMP), started 2026-12-11 02:15, running.

## Now

Task 2: a review of the app (`/review-project`), then the small fixes that help a household member on a phone. Servers: API on :3000 (`npm start` in `backend/`), Vite on :5173.

## Tasks

Decided work from `PLAN.md`. Everything under Now waits for Alp (test data to delete, a screen reader, a real phone), and so do the open points from the last afk review and the look touch-up.

1. [x] Speed pass, part 1: measured. New `npm run speed` in `frontend/` (Playwright, the package cellverse uses): the load and the slowest frames on a phone screen with a 4x slower processor. The scroll, the tabs and the logs stay at 60 fps or more (slowest 21 ms on a tab, 33 ms once on the first log). The load on Slow 4G is 3.6 s: script, then `/auth/me`, then the data. No code fix: each bigger win needs a choice (see Needs you). The numbers are in `PLAN.md`.
2. [ ] A review of the app (`/review-project`), then the small fixes that help a household member on a phone.
