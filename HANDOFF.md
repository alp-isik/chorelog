# afk run handoff

Review this branch before new work. After the merge, remove this file and the "First: review the `afk` branch" line in `PLAN.md`.

Run: desktop (MWAI-GAME-COMP), started 2026-12-11 02:15, running.

## Now

Closing the project. Step 1 `/simplify` is done (this commit). Next: step 2 is done too (backend 215, frontend 162, lint, format, build, the start flow and `npm run speed` in Chrome). Step 3: a fresh agent runs `/code-review` on `git diff main...afk`; fix its clear findings. Then the report under Tasks, Run closed, Now empty. Servers: API on :3000, Vite on :5173.

## Tasks

Decided work from `PLAN.md`. Everything under Now waits for Alp (test data to delete, a screen reader, a real phone), and so do the open points from the last afk review and the look touch-up.

1. [x] Speed pass, part 1: measured. New `npm run speed` in `frontend/` (Playwright, the package cellverse uses): the load and the slowest frames on a phone screen with a 4x slower processor. The scroll, the tabs and the logs stay at 60 fps or more (slowest 21 ms on a tab, 33 ms once on the first log). The load on Slow 4G is 3.6 s: script, then `/auth/me`, then the data. No code fix: each bigger win needs a choice (see Needs you). The numbers are in `PLAN.md`.
2. [x] A review of the app (`/review-project`, 6 helper agents), then the small fixes that help a household member on a phone: 98f7975, f921b78, 5420f06, fa5b3bf, dd3f340, 799f8da, da21eb5, a8df403, 34ba51d, 4b36050, de4e4f0.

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

### UI (done; pictures only on this PC, in the scratchpad `ui-review/`)

U1 HIGH BottomNav.jsx:65-67: at 175-200% text the Profile tab ends off-screen (406/464px > 390) for admins: no log out, account. Fix: pill and icon in px, or min-w-0 and less padding.
U2 HIGH at 200% text, header rows do not wrap: "Last 7 days" (TasksPage.jsx:166) and the theme toggle (AuthLayout.jsx:11) push off-screen, page scrolls sideways. Fix: flex-wrap.
U3 InviteCode.jsx:40: text-4xl + tracking is 327px on a 320 screen; Household and start pages scroll sideways. Fix: smaller on narrow screens, max-w-full.
U4 LoggedToast is last in page order (TasksPage.jsx:205): 29 Tabs to reach Undo, 8 s timer. Fix: put it after the h1 row in the code (still fixed on top).
U5 BUG ChoreList.jsx:136-155, 185-190: with the panel open (amount 3, Earlier, note), the row's Log logs 1 now, ignores the panel, leaves it open. Fix: while panelOpen, a row tap toggles the panel.
U6 OptionsEditor.jsx:173-189: after Save, the button turns into Remove in the same spot, no confirm; "Saved." is far below. Second tap archives or deletes the option. Fix: Save next to Remove, note by the row, or ConfirmStep.
U7 DeleteAccountSection.jsx:80 autoFocus skips the warning for screen readers; last member text does not say the household closes.
U8 archive chore gives no feedback (EditChorePage.jsx:107-108).
U9 danger look not one rule: Delete category, Delete archived chore (for good), Remove option are plain; Remove log, Leave, Delete account red. Fix: button-danger.
U10 at 320px the option rows squeeze (~60px field). Fix: flex-wrap.
U11 "Today 02:18 AM" (time.js:3, hour 'numeric'); "x3", "Low x1" use letter x, use ×; Profile "Points this week" h2 not in the marker style (ProfilePage.jsx:66).
U12 LogPanel.jsx:43 "Pick which one you did." marks no field (fieldset line 124 no aria-invalid/describedby). New chore option error: fixed in 5420f06.
Checks OK: contrast all pairs pass (tightest 4.61:1), focus rings everywhere, reduced motion gated, no console errors.
U5 fixed in the next commit after 5420f06 (row tap closes the open panel).

### Code review (done)

R1 BUG auth.js:217 with register :34 and changeEmail :172: a member can set their email to deleted-<id>@deleted.invalid (isEmail accepts it); when that person deletes their account, the unique index gives 409 and the delete rolls back: they can never delete. Fix: refuse @deleted.invalid in register and changeEmail.
R2 BUG StartPage.jsx:35 with AuthProvider.jsx:83: after "Start household", the invite code shows; when the tab comes back into view, refreshUser runs and RequireNoHousehold sends /start to /: the code screen is gone (owner went to a messenger to send it).
R3 RISK task.js:255 deleteTask: reads isActive, then destroy() with no transaction or lock; a "Bring back" in between deletes an active chore with its logs.
R4 RISK auth.js:182 changeEmail and :200 deleteMe: userWithPassword (lock: true) outside a transaction, so the lock holds nothing; a password change in between is missed.
R5 a11y LoadFailed.jsx:7, StatusScreen.jsx:6: role alert/status added together with the text, so screen readers often say nothing. Skipped: the fix needs a lasting live region in 5 pages, and Chrome reads an inserted role="alert" already; a test with a real screen reader is in Alp's PLAN.

### U1-U3 fixed: tab bar in px, header rows wrap, invite code 3xl under 360 px and may break, login logo 48px. Measured in Chrome at 320 and 390 px, text 100% and 200%: no sideways scroll, last tab on screen. Left: Manage at 320 px and 200% text, 30 px (the Categories row).

### U12 fixed: the "Which one?" group points at "Pick which one you did." (aria-describedby), with a test. U4 skipped: the toast early in the page order is just as far (Shift+Tab) from a row low in the list; a real fix (focus to the toast, or a key) is a design choice.
R6 logout only clears the phone; token works 7 days (same as S4).
R7 LogPanel.jsx:49 with completion.js:125: "Earlier" at the current minute is refused when the phone clock runs ahead.
Dropped by the agent: 2 already in PLAN, backend lint (rule says next time), 1 wrong (description object gives 400).

### User test (done, ran on the code before 799f8da)
T1 a member could set the email `deleted-<id>@deleted.invalid` and block that user's account delete: fixed in 799f8da (R3).
T2 /start "X is ready": a switch back to the tab reloads the user, and the guard jumps to / at once, so the invite code is gone when the owner comes back from a chat app.
T3 a tap on a chore an admin archived meanwhile: "Task not found or not active." (says Task, no next step, row stays).
T4 API only: `POST /categories {name:{}}` joins Sequelize's text to the app's text.
T5 /admin/chores/new: an old option error stays next to the browser bubble for a new one (side effect of the bubble item in PLAN).
T6 duplicate chore names allowed (createTask does not check names).
T7 invite code too wide at 320 px with a desktop scrollbar: fixed in da21eb5.
T8 log times "02:22 AM": 12-hour with a leading zero (same as U11).
Worked: register with ş, ı and emoji, join codes, HTML shown as text, one-tap log, points match SQL, time zones, roles, leave and rejoin, email and password change, archived options, network down, 22 bad bodies give clean 4xx, keyboard focus.
Test data: `AFK-TEST-c1-owner@test.com` (user 74, owner), `afk-test-c1-member@test.com` (user 75), household 45 "afk-test-<b>Işık</b>-Supercalifragilisticexpialido" (code KBWAQQ95), chore 377 "afk-test Gym", logs 1202, 1203 and 3 more.

### R2/T2 fixed: after a start, the new household is in the route state, and `RequireNoHousehold` lets that owner stay on /start until "Go to my household". (34ba51d first removed the guard; the simplify commit put it back, since CLAUDE.md says "Four guards".) Test in App.test.jsx (failed before), and checked in Chrome with the real API: test account afk-start-check-<time>@test.com, household "afk-start-check".

### T3 fixed: a log on an archived chore answers "This chore is not on the list any more. Reload the page." (was "Task not found or not active."). The list does not reload by itself: the row would go away with its message. Test in completions.test.js.

### Tried and undone: T8/U11 `hour: 'numeric'` also turns Norwegian "02:22" into "2:22", so the US "02:22 AM" stays. U10 flex-wrap put the × alone on a second row at 320 px; without it the option name field is about 114 px, enough.

### Simplify (4 agents)
Fixed: the speed script stops its frame observer after each recording (later runs listed old long frames again), and two small cleanups there; a named `tapTogglesPanel` in ChoreList; `labelFailed`/`pointsFailed` in NewChorePage like OptionsEditor; the errorHandler picks the field's own message by origin ("CORE" loses), not by order; a comment on the px logo; the start page guard back (above).
Skipped: one OptionInputs component (C5, a refactor for Alp); bcrypt inside the lock in deleteMe and changeEmail (about 70 ms on rare actions, and the check must see the row as it is locked); NULL email on delete in place of `@deleted.invalid` (a schema change against Alp's choice); two error styles in task.js.
