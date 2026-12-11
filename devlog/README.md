# Devlog

One short entry per work session, newest first. Open work is in [PLAN.md](../PLAN.md). The entries before 2026-12-08 come from the git history.

## 2026-12-11

  - From its review: the 7 days follow the household's calendar, and a day outside the years 2000 to 2999 is not sent (a year typed digit by digit sent 3 requests).
- Fixed from the review:
  - Nobody can take the email a deleted account gets (`@deleted.invalid`): before, a member could block another person's account delete with it.
  - An account delete checks the password, and a chore delete checks that the chore is archived, inside their transaction, so a request at the same moment cannot slip in between.
  - A tap on a row with an open log panel closes the panel. Before, it logged 1 now and left the panel open.
  - The invite code stays on the screen after the owner switches to a chat app and back. Before, the page jumped to the chores.
  - A log on a chore that an admin just archived says "This chore is not on the list any more. Reload the page."
  - At 200% text or on a 320 px screen, no page scrolls sideways, and the last tab stays on screen.
  - Screen readers hear which option field is wrong, in the new chore form and the log panel.
  - From the code review of the run: a failed load on "Go to my household" keeps the code and says so; a removed option takes its error with it; an email change at the moment of an account delete changes nothing.
  - The plan's stale lines are gone, the priority labels come from the points formula, and 3 unused exports are gone. The README no longer gives a test count that goes stale.
- The speed script works like the pull-the-lever copy: it skips frames from before a recording, and a slow first frame now counts. The tab changes to Household and Profile have 1 or 2 frames over 17 ms, and the first log 1 to 4.
- Tried and undone: option rows that wrap at 320 px (the × button sat alone on a second row).
- Log times: a phone in a 12-hour language shows "Today 5:34 AM" (was "05:34 AM"), and a Norwegian one still "Today 05:34". The first try took the zero away from both; the fix asks `Intl` if the language uses 12 hours (the same check as in Cellverse).
- "Earlier" at the current minute works when the phone's clock is a little fast: a time up to 2 minutes ahead counts as now.
- A screen reader reads the delete account warning with the password field.
- Package updates from Dependabot: dotenv 18 (tested with the real `.env`: 219 tests, the server starts), and actions/checkout and actions/setup-node v7 in CI.

## 2026-12-10

- Fixed a flaky frontend test that turned CI red on a plan-only commit: the tab bar test read the page title and focus the moment the heading showed, but the page sets them in an effect just after. On a slow runner it saw the title of the test before. The test now waits for them. Proved with a 30 ms delay on the effects: the old test failed with the CI error, the new one passed.
- The CI workflow ran on GitHub for the first time and passed (backend tests on MySQL, frontend lint, tests and build). The README has its badge now.
- The README shows the chores page on a phone, in light and dark mode (`docs/screenshot.webp`, taken with Playwright from the Demo Household).
- CORS is off unless `.env` has `CORS_ORIGIN`, the frontend's address after a deploy. Before, every site could call the API from a browser. The dev server and a phone on the Wi-Fi need none: the Vite proxy makes the API the same address. 2 new tests, both failed on the old code. Checked in Chrome: the app loads and logs in through the proxy.
- One list on the Household page: each person with their points, a bar, their role and the "⋯" actions, so the names show once. It stays when nobody has points yet, so the roles can still be changed. After an action the focus goes to the "Points" heading. The bars line up, also when only some rows have a "⋯". `HouseholdSection` is gone; its tests moved to `household/household.test.jsx`. Tried in Chrome in light and dark, and at 320px.
- `/group/points` sends each member's role too, so the list needs no merge with `/group` in the browser. 1 backend test changed.

## 2026-12-09

- A browser that blocks site data, or has full storage, no longer shows a blank page or logs in the wrong account. The token and the theme choice are read and saved in `try/catch`: the login then lasts until the page closes, and the system setting picks the theme. The theme script uses `let` and `const`, not `var`. 3 new tests.
- One name rule for households, categories and chores (`models/nameField.js`): a name of only spaces or a number is refused, and spaces around it are removed. A priority sent as a list gets 400, not 500. 4 new tests.
- A new password over 72 bytes is refused: bcrypt reads only the first 72. A root `.gitignore` keeps a `.env` anywhere in the repo out of git.
- Full review: code review, security check, UI review and a user test. The fixes still open are under Now in `PLAN.md`. Dropped: a race between deleting an option and logging it (the option row lock makes the log wait).
- A password change logs out every other phone (`tokenVersion` on the user and in the token). The phone that made the change gets a new token and stays logged in. Tokens from before this change get 401 once: log in again. 3 new tests.
- Rate limits (`express-rate-limit`) and security headers (`helmet`): 10 wrong passwords or invite codes in 15 minutes per address, 10 new accounts in 15 minutes, 300 requests a minute. Right tries don't count, so a household on one Wi-Fi is not locked out by its own logins. 3 new tests.
- Every task answer (create, update, archive, reactivate, the archived list) has the task with its options and its category, like the list. 1 new test.
- The API and the test setup read `DB_PORT` (empty means 3306), so a MySQL container on another port can be reached. Checked with a wrong port (the tests stop) and the right one.
- Accessibility: every error and status line stays on the page and only its text changes (`ErrorMessage`, `StatusMessage`), so screen readers read it. Busy buttons use `aria-disabled` and the focus never gets lost: it goes back to the button that opened a form or a confirm step, or to the section heading after a row goes away. Each page has its own tab title, and its `h1` takes the focus after a tab change. A field that fails a check is marked for screen readers. `scroll-padding-bottom` keeps a focused element out from under the tab bar.
  - Wrong tries no longer lock out a whole home. Login counts per address and email; join, password and email change count per user, each route on its own. Before, 10 wrong invite codes from a kid locked everyone on the Wi-Fi out of login, also with the right password. 3 new tests.
  - A password change no longer logs this phone out when a request with the old token was still on its way. The app logs out on a 401 only when the token it sent is still the saved one. 1 new test.
  - Two password changes at the same moment: the second one now waits and gets "Your current password is wrong.". The check and the change run in one transaction with the user row locked. Before, both passed and both wrote `tokenVersion` 1, so the first phone's token kept working with a password that was gone. 1 new test.
  - A task answer reads the task by its id and the household, like every other query, and gives 404 when the task was deleted at the same moment (before: 200 with an empty task). 1 new test.
  - An empty error or status line stays in the accessibility tree: it is out of the flow (`empty:absolute`), not `display: none`, so a screen reader reads its first text too. 4 new tests.
  - Browser Back to the first page puts the focus on its `h1` again. Only the very first page view keeps the browser's own start. 1 new test.
  - Not a bug, kept as it is: when `tokenVersion` ships, every phone is logged out once, because older tokens have no `ver`. Noted under "Before a deploy" in `PLAN.md`.
- A log made at the same moment as its chore or option is deleted gets 404 "This chore or option was just deleted. Reload and try again." Before: 500 when the delete came right after the write, or 400 with the wrong text when it came before. 3 new tests.
- Login has a looser extra limit per address: 50 failed tries in 15 minutes, on any emails. Before, one address could try 10 passwords on every email. Right tries, and tries the limit per email already blocked, don't count. 1 new test.

## 2026-12-08

- Full code review of `backend/`: 9 findings. Fixed 5:
  - The API and the tests could not log in to MySQL 8 (`caching_sha2_password` without TLS). Allowed the key fetch for a database on localhost only (`config/mysqlAuth.js`).
  - A port in use now stops the start with code 1. Before, it said "Server running".
  - A required comment can't be blank, and a comment must be text.
  - `PATCH` on an option with `isActive` other than `true` gives 400. Before, it was ignored with a 200.
  - Two error texts had em dashes.
- Minor package updates (express 5.3, mysql2, supertest).
- Rebuilt households (branch `households`):
  - A new account is in no household. It creates one and owns it, or joins one with an 8-character invite code. Only admins see the code, and a new code stops the old one.
  - Roles: one owner, admins, members. Only the owner gives the admin role or hands over the household. Admins remove members, only the owner removes admins, nobody removes the owner.
  - Households are never deleted. The last one out closes it. This removes the race where a join could delete another user.
  - Every membership or role change locks the household row by its id. A test of an owner who leaves while someone joins found a deadlock (500) when the join locked through the invite code. Fixed, and 60 rounds pass.
  - New routes under `/api/group`: show, create, join, leave, rename, new code, remove, role, make-owner, points.
  - Points per member for this week, this month or all time, in the household's time zone (Luxon). The tie order is by name.
  - `completedAt` must be a full time with a time zone. Undo works for 24 hours instead of "the same day".
  - Tasks, categories and completions need a household (403). Deleting a task for good is owner only. The token holds only the user id.
- A second review of the rebuild found that rename and new code had no lock: a demoted admin could still use them, and a closed household could get a live code. Fixed with `lockAsAdmin`. Also: times like `T24:00` are refused, and an empty `completedAt` is no longer read as now.
- `/simplify`: one lock helper per role (`lockAsAdmin`, `lockAsOwner`), shared role messages in `utils/roles.js`, `requireGroup` once for the household routes, a lighter points query, and `createTask` and `complete` in the test helpers.
- Updated the README, `backend/CLAUDE.md` and the request files. 144 tests pass.
- Started `frontend/` (Vite, React 19, React Router, Tailwind 4): login, register, a home page that needs login, log out, and a "can't reach ChoreSync" screen with "Try again". The look is a fridge whiteboard with a hand-drawn chore chart (fonts Shantell Sans and Atkinson Hyperlegible).
- 17 frontend tests (Vitest and React Testing Library) for `api.js`, the login flow and the guards. Tried in Chrome against the real API: register, reload, log out, wrong password, login, and the API down and back.
- Merged `backend/CLAUDE.md` into one `CLAUDE.md` at the repo root, with a backend part and a frontend part. The frontend rules moved there from `PLAN.md`.
- Added the VS Code task "Demo" (`.vscode/tasks.json`): the API and the frontend in one go.
- Dark mode: the colors are named tokens with a light and a dark value, and the dark one follows the system setting. `darkreader-lock` keeps Dark Reader off the app. Each text and border pair passes WCAG AA in both modes.
- The "no household" page at `/start`: join with an invite code (typed in any case), or start a household with the phone's time zone and see its code with a Copy button. Two new guards send a user with and without a household to the right page. 23 tests. Tried in Chrome against the real API: wrong code, start, copy, and a second account that joins.
- Backend: `GET /api/completions?days=7` returns only the logs typed in during the last 7 days (by `createdAt`, so a late log still shows and can be undone). 152 backend tests.
- The admin pages. "Manage" in the header, for admins and the owner only (`RequireAdmin` sends others home). `/admin` lists the chores by category with "Edit", the categories (add, rename, delete with a second tap), and the archived chores with "Bring back". Only the owner sees "Delete for good", which needs the exact name typed. `/admin/chores/new` adds a chore with fixed points or "pick one" options in one request. `/admin/chores/:id` saves the fields with one "Save", and each option change at once. The forms check names and points before the API sees them. The tasks page links an admin to "Add the first one" when there are no chores. 62 frontend tests. Tried in Chrome against the real API as owner, admin and member.
- The Household page at `/household`, the fourth tab: the name and time zone (admins edit both, with every time zone in a picker), the invite code with Copy and "Make a new code" (admins), the people with their roles, and a "You" part with "Log out" and "Leave household". The "⋯" on a person shows only what you may do: the owner makes admins and members, hands the household over and removes; an admin removes members. Every change asks first. "Log out" left the header (the start page keeps it). 87 frontend tests. Tried in Chrome as the owner and as a member, in both modes: Sam was made a member and an admin again, and a leave was cancelled.
- The Vitest error came back 3 runs in a row from Git Bash, and passed at once from PowerShell. The trap in `CLAUDE.md` now says to run the frontend tests from PowerShell.
- The tabs are now Chores, Household, Manage (admins) and Profile. The Household tab starts with the points board, then People, the invite code, and the name and time zone. "Leave household" moved to the profile page. New icons: a clipboard with a checklist, the podium, sliders and a person.
- "Last 7 days" on the Chores page folds open and closed, and is closed at first. A "Last 7 days" button next to the Chores heading opens it and scrolls down to it. Demo Flat is renamed Demo Household.
- Shantell Sans for the names of chores, people and the household. Atkinson stays for details, times, points and forms.
- Change your email and password on the profile page. Both need the current password. A wrong one answers 400, not 401, so the app does not log you out. Passwords need at least 8 characters, also at register. 165 backend and 108 frontend tests. Tried in Chrome with a test account: the new password logs in, the old one is refused.
- Our own household in this PC's `choresync_dev`, with the home list. The list is cleaned up: 68 chores became 52, in 9 rooms and Other, with "Clean the toilet" added.
- A wrinkled paper background, made in code, in both modes. Dark mode blends it with soft-light: multiply can only darken, and the dark board is near black. Text keeps AA contrast on the darkest and lightest wrinkles.

## 2026-12-04

- Removed comments that only repeat the code, and fixed the ones that were wrong. Only comments changed.

## 2026-12-02

- Added a README. Renamed `choresync-backend` to `backend`, to make room for `frontend/`.
- Ran a full test of the API and fixed 10 bugs:
  - Database down gives 503, also at login and when a connection breaks mid-query. A start with the database down exits with code 1.
  - Wrong input gives 400, a body over 100 KB gives 413, an unknown route gives a JSON 404.
  - Two admins who leave, or two option deletes, at the same moment: fixed with a transaction and a row lock.
  - Ids: "5" is accepted, "4abc" is refused.
  - `npm ci` works. `npm audit --omit=dev` shows no critical or high.
- 127 Jest tests pass. By hand on a scratch database: 90 bad inputs, both races 10 times, database down and back.
- Marked the backend as unlicensed.

## 2026-10-04

- Categories became their own table. Added a central error handler.
- Removed `isStackable`, cooldown and frequency: logging is trust-based. Completions can be logged late, with a past date.
- Moved the rules for groups and completions to `services/`. Task options became editable. Group fixes and stricter models.
- Added automated API tests with Jest and Supertest (102 tests).

## 2026-10-01

- Usernames: 1 to 30 characters, no blank ones.
- Added `backend/CLAUDE.md` with the overview and the review status.

## 2026-09-29 and 09-30

- Replaced the Postman collection with REST Client files, one per feature, in `requests/`.

## 2026-07-05 to 09-18

- First version of the API: auth, groups, tasks, options and completions. Then reorganised and simplified.
