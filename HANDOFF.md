# afk run handoff

Review this branch before new work. After the merge, remove this file and the "First: review the `afk` branch" line in `PLAN.md`.

Run: desktop (MWAI-GAME-COMP), started 2026-12-11 02:15, running.

## Now

Task 2: a review of the app (`/review-project`), started 02:20 with 6 helper agents. Back: security, sceptic, code shape (their points are under Review notes below). Fixed so far: refused values get the app's own message (98f7975), the plan's stale lines and two deploy items, the priority labels from the formula, 3 unused exports (f921b78). Still running: code review, UI (Playwright), user test (Chrome). Next: merge all findings, fix the clear ones that help a household member, write the report. Servers: API on :3000, Vite on :5173.

## Tasks

Decided work from `PLAN.md`. Everything under Now waits for Alp (test data to delete, a screen reader, a real phone), and so do the open points from the last afk review and the look touch-up.

1. [x] Speed pass, part 1: measured. New `npm run speed` in `frontend/` (Playwright, the package cellverse uses): the load and the slowest frames on a phone screen with a 4x slower processor. The scroll, the tabs and the logs stay at 60 fps or more (slowest 21 ms on a tab, 33 ms once on the first log). The load on Slow 4G is 3.6 s: script, then `/auth/me`, then the data. No code fix: each bigger win needs a choice (see Needs you). The numbers are in `PLAN.md`.
2. [ ] A review of the app (`/review-project`), then the small fixes that help a household member on a phone.

## Review notes (raw, for the report)

### Security (done): no serious hole. Secrets, injection, auth, roles, input, output, setup, packages OK.
S1 auth.js:77 unknown email returns before bcrypt: timing tells which emails exist (1 ms vs 52 ms). Register 409 tells the same. Small. Fix: compare with a dummy hash.
S2 errorHandler.js:62-64 Sequelize default messages pass through: "Task.priority cannot be null", "Task.basePoints cannot be null", two messages run together for username {}. Small, reads badly. Fix: notNull msg on pointsField and priority; first message per field.
S3 local JWT_SECRET 26 chars: add "32+ random bytes" to Before a deploy.
S4 logout only in the browser; token valid 7 days. Fix: "Log out everywhere" (raise tokenVersion) or shorter expiry.
S5 docker-compose.yml:33 API as MySQL root. Before a deploy: own user.
S6 health.js:21-29 shows version, NODE_ENV, uptime publicly. Optional.
Test data: 4 afk-sec-* accounts, 4 households "afk-sec A/B", chores 358-360, log 1199.

### S2 fixed in 98f7975: notNull msg for points and priority, one message per field. 3 tests, 214 pass.

### Sceptic (done)
K1 README sells the API, not the phone app: no "Why" (Alp's household, rebuild of a PHP app), app features squeezed in one sentence. Q1: (a) add Why + "In the app" above Features, API details lower. Pick a.
K2 backend has no linter/formatter; CI has no format check in either job; frontend oxlint vs global ESLint, no decision why. Q2: (a) oxlint + Prettier in backend like frontend, write down why oxlint; (b) ESLint. Pick a.
K3 PLAN drift: :28 "think of a new app name" (done by rename); :23 GitHub topics exist (8, missing react/tailwindcss/vite); afk test data listed twice (:8, :23); README picture + README GIF are one job; :38 "tell the household every phone logs out" (never deployed); :43 hosting "shelved until frontend works" (frontend works); :12 MWAI-GAME-COMP chorelog_dev exists now (API healthy on this PC).
K4 public PLAN quotes not cleaned ("markus doesnt like me using his apps name", "idk", "duolingofy"); Markus's opinion in a public repo; test logins and PC name in public docs. Q3: (b) drop Markus quote, move PC name and test logins to CLAUDE.local.md. Pick b.
K5 decisions written twice (PLAN Decisions and CLAUDE Design decisions). Fix: CLAUDE keeps the rule, PLAN the why.
K6 deleted account keeps its username on logs. Q4: (b) "Deleted member", keep points. Pick b.
Small: README "210 tests" stale; points/ folder one file; choresync key move can go later; devlog entries long; no e2e in CI.

### Code shape (done)
C1 task + options created in 2 places (controllers/task.js:116-143, services/choreList.js:44-66). One createTaskWithOptions in services/task.js.
C2 controllers/taskOption.js: add/update lock group row, delete locks option rows and reads task outside the transaction (:102-113). Move to services/taskOption.js, lockGroup in all 3.
C3 controllers/auth.js:203-220 delete account runs the group transaction; services/group.js exports lockSelf/leaveInTransaction only for it. Move to services/group.js deleteAccount.
C4 save/saveRow copied 3x (ArchivedChores, CategoryManager, OptionsEditor); MemberList saveRow different. useSaveRow hook.
C5 option name/points inputs 3x, drifted: NewChorePage.jsx:139-163 has no aria-invalid/aria-describedby. One OptionInputs.jsx.
C6 type checks 3 ways in backend (requireText vs inline; isBooleanOrMissing vs inline). utils/checks.js.
C7 layout: points/PointsBar -> tasks/; household/LeaveSection -> profile/; usualChores -> tasks/usualChores.js; tasks/time.js header; CLAUDE Structure.
C8 small copies: log line (ProfilePage:123-130, RecentLogs:66-73); chevron SVG (TasksPage:192, ChoreList:94); class string x3.
C9 ChoreFields.jsx:10-14 hard-codes x1/x2/x3; use PRIORITY_MULTIPLIERS from tasks/points.js.
C10 archiveTask/reactivateTask same body; 404 sent 2 ways.
C11 ProfilePage stats() 90 lines -> 4 components.
C12 dead: GET /tasks/:taskId/completions unused by app (Alp decides); unused exports MAX_POINTS, dayKey, isValidPoints.
C13 names: userWithPassword -> checkCurrentPassword; pick* -> read*; state current -> currentPassword; :taskId vs :id.
C14 "Admin only." comments repeat routes.
