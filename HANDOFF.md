# afk run handoff

Review this branch before new work. After the merge, remove this file and the "First: review the `afk` branch" line in `PLAN.md`.

Run: desktop (MWAI-GAME-COMP), started 2026-12-11 02:15, closed 02:51, opened again 03:14 for its Ideas, closed 03:35, opened again 03:56, closed 03:59, opened again 05:33, closed 05:42, opened again 06:09, closed 06:18, opened again 07:09, closed 07:10.

## Now

Nothing: the run of this project is closed. The report is below.

## Tasks

Decided work from `PLAN.md`. Everything under Now waits for Alp (test data to delete, a screen reader, a real phone), and so do the open points from the last afk review and the look touch-up.

1. [x] Speed pass, part 1: measured. New `npm run speed` in `frontend/` (Playwright, the package cellverse uses): the load and the slowest frames on a phone screen with a 4x slower processor. The scroll, the tabs and the logs stay at 60 fps or more (slowest 21 ms on a tab, 33 ms once on the first log). The load on Slow 4G is 3.6 s: script, then `/auth/me`, then the data. No code fix: each bigger win needs a choice (see Needs you). The numbers are in `PLAN.md`.
2. [x] A review of the app (`/review-project`, 6 helper agents), then the small fixes that help a household member on a phone: 98f7975, f921b78, 5420f06, fa5b3bf, dd3f340, 799f8da, da21eb5, a8df403, 34ba51d, 4b36050, de4e4f0.
3. [x] The main flows in a real browser, in CI (Idea of this run): `npm run test:flows` in `frontend/` (`e2e/main-flows.js`) runs register, start, join with the code, log, Undo and delete both accounts in Chrome on a phone screen, against the built app and the API. 4 tests pass on this PC; with Undo broken on purpose, the Undo test fails. CI gets a `flows` job (MySQL, the API, the built app); it runs only on main and pull requests, so it has not run yet.
4. [x] The speed script in line with the pull-the-lever copy (Idea of that run): it skips long frames from before a recording, reads the last ones before it stops, waits 300 ms before each action so a slow first frame counts, and closes Chrome and the preview server when a step fails. Three runs: the tabs to Household and Profile have 1 or 2 frames over 17 ms (18 to 36 ms), the first log 1 to 4 (30 to 36 ms); the new numbers are in `PLAN.md`.
5. [x] The speed script waits for the first paint entry (up to 5 s, else `null`) and for the web fonts before it reads the load, like the pull-the-lever copy. Before, a paint entry that came late would stop the script with an error, and the font size could read 0 while the fonts still loaded. Checked: 2 runs and 1 on Slow 4G (3.6 s, as before); a fresh code review found no bug.
6. [x] Log times in a 12-hour language have no leading zero: "Today 5:34 AM" (was "05:34 AM"); Norwegian stays "Today 05:34" (`makeTimeFormat` in `frontend/src/tasks/time.js` asks `Intl` for the hour cycle of the language). Checked: a unit test (fails on the old code), frontend tests, lint, format, build, `npm run test:flows` (4/4), and the Profile page in Chrome in `en-US` and `nb-NO` with a new account.
7. [x] The priority labels and the log amounts use the times sign: "High ×3" and "Gym ×2" (was the letter x; a screen reader now says "times"), from the review's U11. Checked: frontend tests (2 read the labels), lint, format, build; the × is in the app's fonts already (the close buttons).
8. [x] "Earlier" at the current minute works when the phone's clock runs a little ahead of the server's (the review's R7): a time up to 2 minutes ahead counts as now; more is still refused. Checked: a new backend test (fails on the old code), all 217 backend tests.
9. [x] The delete account warning is read out with the password field (the review's U7): the focus goes to the field, and the field now points to the warning (`aria-describedby`). Checked: a new frontend test (fails on the old code), 167 frontend tests, lint, format, build. From the task 6 review (no bug): the `formatLogTime` comment gives a 12-hour example too. From the review of tasks 7 to 9 (no bug): a phone clock more than 2 minutes fast gets "That time is ahead of the server's clock. Check the clock on your device." (was "from the year 2000 up to now"); the password field also points to the wrong-password error (`describedBy` in `FormField`); 2 comments match the code again.
10. [x] A date range on the points board (an idea from Alp in `PLAN.md`): the Household page has a 4th choice, Dates. It shows the last 7 days first ("From Saturday 5 Dec to Friday 11 Dec."), and two date fields, First day and Last day, pick any range; a first day after the last day is marked and not sent, and the points of the last good range stay. `GET /group/points?period=range&from=2026-12-01&to=2026-12-07` counts whole days in the household's time zone, both days included. Checked: 2 new backend tests (the day edges in Oslo time, and wrong dates), 219 backend tests, 1 new frontend test, 168 frontend tests, lint, format, build, and Chrome on a phone screen in light and dark with a new test account.
11. [x] From the simplify pass and the code review of task 10: the Dates choice starts on the last 7 days in the household's calendar, not the phone's (a member abroad near midnight got the wrong days); a day outside the years 2000 to 2999 is not sent (a year typed digit by digit sent 3 requests for almost all history, and a 5-digit year got a 400 in place of the list), and the API refuses it too (a range up to year 9999 runs past what MySQL stores); a bad range is refused before any query; the error line stays on the page, as `CLAUDE.md` asks; `backend/requests/group.http` has a range example. Checked: new test cases on both sides, 219 backend and 168 frontend tests, lint, format, build, and Chrome again with a second test account.
12. [x] A whole-branch code review (main...afk, a fresh agent), to find clashes between tasks. No real bug. Fixed: the "last 7 days" test counted back in steps of 24 hours, so it failed for a few hours around each clock change (checked: with the clock at 23:30 on the night of the October change, the old test failed and the new one passes); it now counts calendar days. The README gives the years a range may use (2000 to 2999). The `CLAUDE.md` lines went to Needs you 13. Checked: 168 frontend tests, oxlint, the frontend format check.

## Report

### Needs you

1. **README order** (the sceptic's point): the README sells the API first, and the phone app gets one sentence. Options: (a) add a short "Why" (our household, a rebuild of Markus's PHP app) and an "In the app" part above Features, with the API details lower; (b) leave it. Pick a: a recruiter opens the README and should see the app first.

2. **Public quotes in PLAN.md**: the plan quotes you word for word ("idk", "duolingofy the streak") and has Markus's opinion of the name, test logins and the PC name, in a repo that goes public. Options: (a) leave it; (b) drop the Markus line, move the test logins and the PC name to `CLAUDE.local.md`. Pick b.

3. **A deleted member on old logs**: the logs of a deleted account still show the person's username. Options: (a) keep the name; (b) show "Deleted member" and keep the points. Pick b: a deleted account should not keep a name on the board (GDPR).

4. **Save turns into Remove** (Manage > a chore's options): after Save, the same spot shows Remove, so a second tap archives or deletes the option, with no confirm. Options: (a) Remove asks first (the confirm step the app has); (b) Save and Remove side by side. Pick a.

5. **Small API fixes before a deploy**, one yes for all, or pick: (a) the login answers as slowly for an unknown email as for a wrong password (now 1 ms against 52 ms, which tells who has an account); (b) "Log out everywhere" on the Profile page (today a log out clears only this phone, and the token works 7 days); (c) allow a log 2 minutes in the future, for a phone clock that runs ahead ("Earlier" at the current minute is refused). Pick all 3.

6. **Load speed on a slow network** (3.6 s on Slow 4G): (a) ask for `/auth/me` before the script has loaded (about 0.6 s faster, touches the login); (b) fixed font weights in place of the variable font (fewer bytes, a new package); (c) leave it. Pick a.

7. **Code shape** (refactors the review found, no change for a user): one place that makes a chore with its options (C1); the option routes in a service with one lock rule (C2); the account delete in the group service (C3); one save-a-row hook for 3 lists (C4); one option inputs component for 3 forms (C5); one set of type checks in the backend (C6); 4 files in better folders (C7); the profile stats in 4 parts (C11). Pick: all, in one session with the tests as the safety net.

8. **The deleted account's email**: it becomes `deleted-<id>@deleted.invalid`, and the API refuses that domain at register and email change. The code review found a hole: MySQL compares emails without accents, so `deleted-5@delèted.invalid` gets past the check and still blocks user 5's delete. Options: (a) add a random part, `deleted-<id>-<random>@deleted.invalid`, so nobody can guess it, and drop the check (this changes the format that the CLAUDE.md rule "Archive, don't delete" names); (b) an empty email (NULL), a schema change. Pick a.

9. **Small UI points**: (a) the archive button gives no message (U8); (b) "Delete category" and "Delete for good" are not red like the other deletes (U9); (c) two chores can have the same name (T6); (d) the delete-account field takes the focus before the warning is read (U7). Pick a, b and d; c is your call.

10. **A linter and formatter in the backend** (your rule: every project gets them, and CI runs them): the backend has neither. Options: (a) oxlint and Prettier, like the frontend; (b) ESLint and Prettier, as the rule names them and cellverse has. Pick a: one tool in one repo. Prettier will reformat many backend files once.

11. **The unused API route** `GET /tasks/:taskId/completions`: the app does not use it. Options: keep it for API users, or remove it. Pick keep.

12. **`CLAUDE.md` line 112** says "a phone clock that runs ahead gets a 400". Since task 8, up to 2 minutes ahead is stored as now, and only more gets the 400. A rule file change, so it waits for your yes: "a phone clock more than 2 minutes fast gets a 400". My pick: yes.

13. **`CLAUDE.md` lines 68, 99 and 109** (from the whole-branch review): line 99 says the Household page shows the points "for the week, the month or all time", and line 68 that the week and the month start in the household's time zone; since task 10 there is a range of days too, also in that time zone. Line 109 lists the guard "logged in without a household", but `RequireNoHousehold` (`frontend/src/auth/guards.jsx`) now also lets in a member who just started a household (the `newHousehold` route state). Options: (a) add the range to lines 68 and 99, and the start case to line 109; (b) leave them. My pick: a. It is a rule file, so it waits for your yes.

### What you see now

- A screen reader reads the delete warning when the password field gets the focus (task 9 commit).
- "Earlier" at the current minute no longer fails on a phone whose clock is a little fast (task 8 commit).
- The priority labels and log amounts read "High ×3" (task 7 commit).
- Log times read "Today 5:34 AM" on a phone in a 12-hour language, "Today 05:34" in Norwegian (task 6 commit).
- Speed: `npm run speed` in `frontend/` measures the load and the frames on a slow phone (62af513).
- A refused value says what is wrong in the app's words, one message per field (98f7975, da8a53d).
- The plan has no stale lines, and the priority labels come from the points formula (f921b78).
- A wrong option name or points in the new chore form, and a missing pick in the log panel, are marked for screen readers (5420f06, a8df403).
- The README no longer gives a test count that goes stale (fa5b3bf).
- A tap on a row with an open log panel closes the panel, and does not log 1 now (dd3f340).
- Nobody can take the email of a deleted account to block that delete; account and chore deletes are safe from a request at the same moment (799f8da).
- At 200% text or 320 px wide, no page scrolls sideways, and the last tab stays on screen (da21eb5).
- The invite code stays on the screen after the owner shares it from another app and comes back (34ba51d, da8a53d).
- A log on a chore that was just archived says "This chore is not on the list any more. Reload the page." (4b36050).
- After the code review: a failed load on "Go to my household" keeps the code and says "Your household did not load. Try again."; a removed option takes its error with it; an email change at the moment of an account delete changes nothing (2 frontend and 1 backend test, each failed first).
- `npm run test:flows` in `frontend/` runs the main flows in Chrome on a phone screen: register, start a household, join with the code, log, Undo, and delete both accounts. CI runs it in a new `flows` job (8c7bc5e).
- The speed script skips frames from before a recording and counts a slow first frame; its numbers in `PLAN.md` are new (fdeff27).
- CI checks the frontend format too, as your rule asks (6933572). The `afk` branch has no CI run: CI runs on `main` and pull requests.
- On the Household page, a 4th choice, Dates, shows the points of the last 7 days, and two date fields pick any first and last day (170a551).

### Demo

1. Run `npm run dev` in `backend/` and `npm run dev` in `frontend/`, then open http://localhost:5173 on a phone-size window.
2. Make a new account and start a household: the invite code shows. Switch to another tab and back: the code stays.
3. On the chores page, open a chore's "⋯" panel, then tap the row: the panel closes.
4. Set the browser text to 200% (Settings > Appearance > Font size): no page scrolls sideways, and all 4 tabs show.
5. Run `npm run build`, then `npm run speed` and `npm run test:flows` in `frontend/`, with the API on (`npm start` in `backend/`).
6. On the Household page, tap Dates: the last 7 days show. Set First day after Last day: the field says why. Pick a past week: its points show.

### Decisions I made

- Task 10 (170a551 and the simplify commit): Dates opens on the last 7 days in the household's calendar, and the server counts those days in the household's time zone (like Week and Month). A wrong range keeps the last good range on screen. A day before 2000 is not sent (a year typed digit by digit passes 0002, 0020 and 0202 on its way). The API takes `period=range` with `from` and `to`, both days included, so `period` stays the one switch.
- Task 8: a phone clock may run up to 2 minutes ahead (`CLOCK_AHEAD_MS` in `backend/services/completion.js`); such a log is stored at the server's now, so it can show a minute earlier than picked, and at midnight it can fall on the day before.

- The start page guard lets through the owner who just started a household, from the route state, so the "Four guards" rule stays true (da8a53d).
- After a log on an archived chore, the list does not reload by itself: the row would go away with its message (4b36050).
- The tab bar and the login logo use px, so a big text setting does not push them off the screen (da21eb5).
- The error handler picks a field's own message over Sequelize's ("CORE") one (da8a53d).
- Not done: an always-present live region for the load errors (R5: Chrome reads an inserted alert already; your screen reader test in PLAN decides), the Undo toast earlier in the page order (U4: just as far from a row low in the list).
- The flow test uses Node's test runner and playwright-core, like cellverse's UI tests and this repo's speed script: no new package. It lives in `frontend/e2e/`, and its file name has no `.test`, so Vitest does not pick it up (8c7bc5e).
- The flow test deletes its own 2 accounts at the end, through the app's Delete account, and a failed run deletes them through the API, so no run leaves a live account (8c7bc5e, simplify commit).
- From `/simplify`: the flow test and the speed script share one file of browser steps (`e2e/app-steps.js`), so a label on the register, start or login page is written once; the flow test moves between pages with the tab bar, like a person; the API check throws, so the speed script has one way to fail; the CI job installs the API without its test tools, and prints the API log when a step fails.
- Tried and undone: option rows that wrap at 320 px (the × sat alone on a line).

### Skipped and not checked

- Task 12, from the whole-branch review, not changed: `deleteMe` checks the password after the leave, on purpose (the lock order of every household change; the transaction undoes the leave on a wrong password), so an owner with others who gives a wrong password hears "hand over first" first. `dayKey` and `dayBefore` stay in `profile/stats.js`, though the Household page uses them too: a new shared file would also need a line in the `CLAUDE.md` code map, for a small gain.
- Task 10, not done: a Household page left open past midnight keeps its old 7 days in the date fields until a reload; the date range was not checked with a screen reader or on a real phone.
- Tasks 6 to 9: the simplify pass was done by me on the small changes (about 80 lines), not by 4 agents; 2 fresh agents ran the code review.
- From the task 6 review, not fixed: no test covers `formatLogTime` itself (only `makeTimeFormat`), since the device language cannot be set in the test; "Today" and "Yesterday" are English, but other days follow the device language ("man. 7. des." on a Norwegian phone), older than this branch: a choice for you (all English, or all in the device language). U7's second half (the last member is not told the household closes) is not done.

- From the code review (closing commit): the flow test closes Chrome and the preview server also when its cleanup fails, says so when a cleanup login or delete fails, and skips the tests after a failed one (each would wait out a 30 s timeout); the `flows` job stops after 10 minutes; the preview server prints its proxy errors; the docs say a deleted account is archived and name the new CI job; the speed script says `framesOver17ms` again, since on a 144 Hz screen a 14 ms frame also misses a refresh.
- From the code review, not done: a database of its own for local flow runs (each run leaves 2 archived accounts and a closed household in `chorelog_dev`, listed under test data).
- The pull-the-lever speed script says `droppedFrames` for frames over 17 ms: on a screen faster than 60 Hz that count is a floor. Rename it there when that project is opened again.
- From `/simplify`, not done: one CI job for the backend tests and the flows (they would run one after the other); a 2-frame wait in place of the 300 ms before each speed measure (the wait makes sure frames run before the action); the in-page frame helper stays as in the pull-the-lever copy; an accessible name on the invite code (`aria-label` on a paragraph is not read out); `RATE_LIMITS=off` for local flow runs (5 runs in 15 minutes is enough).
- The `flows` CI job has not run: CI runs only on `main` and pull requests. It passed the same steps on this PC (4 tests), not on the Ubuntu runner. Watch the first run after the merge.
- A real screen reader and a real phone: they need you (in PLAN).
- Manage at 320 px with 200% text still scrolls 30 px sideways (the Categories row).
- The backend linter and formatter: Needs you 10.
- From the code review, small, not fixed: the speed script counts a login that lands on /start as working (a half-made test account then times out); the browser's Back button can show an old invite code under "<name> is ready" after a renew.
- Not built: QR codes from the invite code (PLAN Next, the roadmap's next step). It needs a QR package, and none of your repos has one, so a run may not add it. The well-known one is `qrcode` on npm (MIT license, check before install).
- No stash.
- Test data in `chorelog_dev`, not deleted: `speed-check@test.com` (household "Speed check", with logs from `npm run speed`); 4 `afk-sec-*` accounts, households "afk-sec A/B", chores 358-360, log 1199; `AFK-TEST-c1-owner@test.com` (user 74), `afk-test-c1-member@test.com` (user 75), household 45 "afk-test-<b>Işık</b>-Supercalifragilisticexpialido", chore 377 "afk-test Gym", logs 1202, 1203 and 3 more; accounts `afk-start-check-<time>@test.com` with households "afk-start-check" (2 runs); from the flow test runs, deleted accounts (`flow-owner-<time>`, `flow-member-<time>`, now `deleted-<id>@deleted.invalid`) and their closed households "Flow check <number>"; `afk-time-<time>@test.com` with household "afk time check <number>" and 1 log (task 6); `afk-range-1796965922101@test.com` and `afk-range-1796966225095@test.com` with households "afk range check 22101" and "afk range check 25095", 1 log each (task 10).

### Ideas

- For claude-config: the review-project skill could tell its UI agent to measure at 200% text; it found the worst layout bugs of this run.

## Review notes (the details behind the report)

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
U7 DeleteAccountSection.jsx:80 autoFocus skips the warning for screen readers; last member text does not say the household closes. First half fixed in task 9.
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
R7 LogPanel.jsx:49 with completion.js:125: "Earlier" at the current minute is refused when the phone clock runs ahead. Fixed in task 8.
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

### Tried and undone: T8/U11 `hour: 'numeric'` also turns Norwegian "02:22" into "2:22", so the US "02:22 AM" stayed (fixed in task 6 with an hour cycle check). U10 flex-wrap put the × alone on a second row at 320 px; without it the option name field is about 114 px, enough.

### Simplify (4 agents)

Fixed: the speed script stops its frame observer after each recording (later runs listed old long frames again), and two small cleanups there; a named `tapTogglesPanel` in ChoreList; `labelFailed`/`pointsFailed` in NewChorePage like OptionsEditor; the errorHandler picks the field's own message by origin ("CORE" loses), not by order; a comment on the px logo; the start page guard back (above).
Skipped: one OptionInputs component (C5, a refactor for Alp); bcrypt inside the lock in deleteMe and changeEmail (about 70 ms on rare actions, and the check must see the row as it is locked); NULL email on delete in place of `@deleted.invalid` (a schema change against Alp's choice); two error styles in task.js.

### Code review of main...afk (fresh agent, high)

Fixed: 1 a failed user load on "Go to my household" sent the owner back to the forms (refreshUser returns the user now); 3 a removed option left its error on the next row; 4 an email change could write a real email onto an account deleted at the same moment (userWithPassword checks isActive, 401); 5 the speed script showed a wrong layout time for a frame with no render step.
Needs you: 2 the accent hole in the deleted-email check (Needs you 8). Not fixed, small: 7 speed script login on /start, 8 Back shows an old code. Checked, no change: 6 the tab switch test failed on the old code, so it does catch the bug. 9 backend lint: Needs you 10.
