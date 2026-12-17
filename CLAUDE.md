# ChoreLog

A household chore tracker. Members of a household log the chores they do and earn points. `backend/` is the REST API, `frontend/` the React app, made for phones. The household is called "group" in the API code.

- What comes next: [PLAN.md](PLAN.md). What was done, and when: [devlog/README.md](devlog/README.md).
- Run both: the VS Code task "Demo" (Ctrl+Shift+B), in `.vscode/tasks.json`.
- The test names say what each feature is meant to do.

## Backend

Paths in this part are inside `backend/`.

### Stack
Node + Express 5, MySQL + Sequelize 6, JWT auth (own implementation, bcryptjs), Luxon for time zones.

### Commands
- `npm run dev`: start with nodemon (auto-restart)
- `npm start`: start normally. It does not reload: restart it after a backend change.
- `npm run load-chores -- <email> <starter|home> [--archive-others]`: loads a list from `data/choreLists.js` into that person's household, in the database `.env` points to. A chore whose name is already active is skipped. `--archive-others` archives the household's other active chores.
- `npm test`: run the automated tests (Jest + Supertest). Needs MySQL running, not the server. Uses its own `chorelog_test` database, which is created if missing and emptied at the start of every run. Never touches `chorelog_dev`.
- `npm run lint` (oxlint, the same rules as the frontend without the React ones), `npm run format` (Prettier, the frontend's settings).
- Manual API testing: `requests/*.http` (REST Client extension). Each file is self-contained; run its SETUP requests first.
- `docker compose up --build`: the API and its own MySQL in containers (`Dockerfile`, `docker-compose.yml`), with `.env` for the values. `.github/workflows/ci.yml` runs the backend lint, format check and tests against MySQL, the frontend lint, format check, tests and build, and the main flows in Chrome on GitHub.

`chorelog_dev` holds throwaway test data. To start clean, register a new account and create a household.

### Tests
- `tests/*.test.js`, one file per feature. Each test makes its own users with the helpers in `tests/helpers.js`, so tests don't depend on each other or on the order they run in: `newAccount()` is in no household, `newUser()` owns a new household (time zone Europe/Oslo), `newMemberOf(owner)` has joined the owner's household with its invite code. `createTask` and `complete` make a task and log it.
- `as(user).post("/api/...")` sends a request as that user.
- `tests/setup/` points the app at the test database and wipes it before each run. It refuses to wipe a database whose name doesn't end in `_test`.
- When behaviour changes, change or add the test in the same commit. Run `npm test` before committing.

### Structure
server.js → app.js → routes/ → middleware/auth.js → controllers/ → (services/) → models/ → MySQL

- `app.js` builds the Express app; `server.js` connects to the database and starts it. They are separate so the tests can load the app without opening a port. CORS is on only when `.env` has `CORS_ORIGIN` (the frontend's address after a deploy); the dev server's proxy needs none.
- `config/env.js` loads `.env` and stops the server at startup if a value is missing. `config/mysqlAuth.js` lets mysql2 log in to MySQL 8 without TLS, for a database on localhost, or on a private network when `DB_PRIVATE_NETWORK=true` (set in `docker-compose.yml`).
- `models/fields.js` holds the column rules that more than one model uses: `nameField` (text, trimmed, not blank) for names, labels and usernames, and `pointsField` (a whole number from 0 to `MAX_POINTS`, 100, never a list).
- `models/index.js` defines all relationships and adds the foreign keys (e.g. `groupId` on users).
- `controllers/` read the request and send the response. Simple ones (`auth`, `category`, `task`, `taskOption`) also talk to the models directly.
- `services/` hold the rules and database calls where there are real rules: `services/group.js` and `services/completion.js`. Their controllers only pass values in and send the result back. `services/choreList.js` adds a ready-made chore list to a household.
- `data/choreLists.js` holds the ready-made lists: `STARTER_CHORES` (16 common chores) and `HOME_CHORES` (our own household). `scripts/loadChores.js` loads one into a household.
- `utils/AppError.js` is an error with an HTTP status. Services throw it (`throw new AppError(400, "...")`) because they have no `res`.
- `middleware/errorHandler.js` formats every error: `AppError`, duplicate values (409), failed validation or a value MySQL refuses (400), broken JSON (400), a body over 100 KB (413), database down (503), anything else (500, logged). An unknown route gets a JSON 404 from `app.js`. Express 5 forwards errors from async handlers to it, so controllers have no `try/catch`.
- `middleware/rateLimits.js`: the guess limits (10 failed tries per 15 minutes, each route its own counter): `loginLimit` per address and email, `joinLimit`, `passwordLimit`, `emailLimit` and `deleteLimit` per user, so one person's wrong tries never lock out another. Login also has `loginAddressLimit`: 50 failed tries per 15 minutes per address, so one address can't try a few passwords on many emails. It runs after `loginLimit`, so tries that `loginLimit` blocks don't count. `signupLimit` (register, per address) and `apiLimit` (300 a minute per address on all of `/api`). `helmet` sets security headers in `app.js`. The tests run with `RATE_LIMITS=off` (`tests/setup/testEnv.js`); `tests/rateLimits.test.js` and `tests/loginAddressLimit.test.js` turn them on.
- `middleware/checkId.js` refuses an id in the URL that is not a whole number from 1 up (`router.param`). `utils/wholeNumber.js` reads whole numbers from a number or a text like "5". `utils/optionLabels.js` refuses a second option with the same name on one chore.
- `utils/token.js` creates the JWT. It holds only the user id and `tokenVersion`.
- Endpoints: `/api/auth`, `/api/categories`, `/api/tasks` (including `/:id/options` and `/:taskId/complete`), `/api/completions`, `/api/group` (the household, its members, roles and points). `/api/health` is public and reports status, version, uptime and whether the database answers (503 if not).
- Models are PascalCase (`TaskOption`); tables are lowercase snake_case plural (`task_options`), set via `tableName`.

### Rules
- Every query must be limited to the user's group (`req.user.groupId`).
- `role` and `groupId` are read fresh from the DB in `verifyToken`. The token holds only the user id and the user's `tokenVersion`. A password change raises `tokenVersion`, so every older token gets 401, and sends a new token back to the phone that made the change. `POST /auth/logout-everywhere` raises it too and sends no new token: the app then logs out this phone.
- Login checks the password also for an unknown email, against `NO_ACCOUNT_HASH` in `controllers/auth.js`, so both answers take the same time. Every hash uses `HASH_COST`.
- Routes check access with the middleware in `middleware/auth.js`: `requireGroup` (403 "Create or join a household first."), `requireAdmin` (owner or admin), `requireOwner`.
- Every change to who is in a household, or to a role, runs in a transaction that first locks the household row by its id (`lockGroup` in `services/group.js`), then reads the acting user again under the lock. Lock by id only: locking through the invite code index deadlocked with a leave.
- `passwordHash` is excluded from every query by default; only login asks for it, with `User.scope("withPassword")`.
- Unique columns are declared as a named index in the model's `indexes`, never `unique: true` on the column. With `sync({ alter: true })`, `unique: true` adds another copy of the index on every start (MySQL allows 64 per table).
- `.env` holds secrets and is never committed; `.env.example` lists the needed variables.

### Design decisions
Decided on purpose. Don't "fix" these without asking.

- **Points are never stored.** They are calculated live in `services/completion.js`: (basePoints or option points) × priority multiplier (low 1, medium 2, high 3) × quantity. This means changing a task's points or priority also changes the points of its past completions. That is intended: if a chore turns out to deserve more points, the history follows without anyone re-logging.
- **Trust-based.** The app does not police logging: no cooldowns, any task accepts a quantity (`isStackable`, `cooldown` and `frequency` were removed 4 Oct 2026). The only limits keep it fair: quantity 1 to 10 in one log (`MAX_QUANTITY` in `services/completion.js`), points 0 to 100 for a chore or an option. The app ignores a second tap on the same chore row for 1 second: that stops a double tap, it is not a cooldown.
- **Late logging.** A completion can be given a past `completedAt`, never a future one. `createdAt` is when it was typed in, `completedAt` is when the chore happened. `completedAt` must be an exact time with a time zone (`2026-09-29T18:30:00Z`): a date alone is refused, because the server can't know which day it is for the user. The frontend sends it. A completion can be deleted for 24 hours after it was typed in, by the person who logged it or an admin.
- **Time zones.** Every moment is stored in UTC. Each household has a `timeZone` (IANA name, like `Europe/Oslo`, default `UTC`). "This week" (from Monday), "this month" and a range of days (`from` and `to`, both included) for the points start in that zone, so everyone in the household sees the same totals, also when one of them travels.
- **Options are for "pick one"** (Push / Pull / Legs). Things that can happen together (Cardio on top) are separate tasks, grouped by a category. Options are shown in the order they were created (by id). Two options of one chore can't have the same name, compared trimmed and without case ("Push" and " push "), archived ones too. An add or a rename locks the household row, so two at the same moment can't both pass.
- **An option that has been logged is archived, not deleted** (`TaskOption.isActive`), because its completions need it for their points. The delete route does this by itself: never logged means really deleted, logged means archived. Archived options can't be picked for new logs and can be brought back with `isActive: true`. Task responses include all options with their `isActive` flag; the frontend hides archived ones in the picker. A task with options always keeps at least one active option.
- **Categories** are their own table, one per task, unique name per group (case-insensitive). Deleting a category leaves its tasks uncategorized.
- **Archive, don't delete.** Tasks, task options and users have `isActive`. Deleting a user row would cascade and wipe their completions, so "Delete account" (`DELETE /auth/me`, with the current password) sets `isActive` to false, replaces the email with `deleted-<id>-<random>@deleted.invalid` (the random part is made at the delete, so nobody can take the address first) and the username with "Deleted member" (`utils/deletedMember.js`): the login and the token stop working, the person can register again with the email, and the logs keep their points under "Deleted member". `services/completion.js` also sends that name for accounts deleted before the name was replaced. It leaves the household first in the same transaction (`leaveInTransaction`), so an owner with others must hand it over first. Deleting a task for good (archived first, name typed to confirm) is owner only, because it deletes its history.
- **Households.** Each person has their own account. A new account is in no household (`groupId` and `role` are null). It creates one (and owns it) or joins one with its invite code. One household at a time: leave first to join another.
- **Roles: owner, admin, member.** A household has exactly one owner, who can't be removed or demoted. Only the owner makes or unmakes admins and hands over ownership (`make-owner`; the old owner becomes an admin). Admins manage tasks, categories and members, and can remove members but not admins. So two admins can never demote or remove each other, and a household never ends up without an owner. Built for a parent with a kid as much as for flatmates: a member can't change points or remove anyone.
- **Invite codes.** 8 letters and digits, without 0/O and 1/I. Only admins see the code. An admin can make a new one, and the old one stops working at once.
- **Leaving.** The owner must hand over first, unless they are the last one. The last one out closes the household: the invite code becomes null. Households are never deleted, so their history stays. Someone who leaves keeps their completions in the old household, but is not on its points list.
- **Starter chores.** A new household gets the 16 common chores only when it asks (`starterChores: true`). The API default is none; the frontend tick box is on by default.
- **`sync({ alter: true })`** stays for development. Before deploying anywhere real, replace it with migrations.

## Frontend

Paths in this part are inside `frontend/`.

### Stack
React 19 with Vite, React Router, Tailwind CSS 4, plain JavaScript and `fetch`. No TypeScript, no axios, no React Query (decision in PLAN.md). Fonts come from npm (`@fontsource`), not from Google.

### Commands
- `npm run dev`: the dev server on port 5173, open to the local network for phones. It sends every `/api` call to the API on port 3000.
- `npm test`: Vitest and React Testing Library with a fake `fetch`. Needs no API or database.
- `npm run lint` (oxlint, with `no-var` and `prefer-const`: `const` by default, `let` only for a value that changes), `npm run format` (Prettier), `npm run build`.
- `npm run speed` (after `npm run build`, with the API on): the load, and the slowest frames on a scroll, the tab changes and a log, on a phone screen with a 4x slower processor (`scripts/measure-speed.js`, Playwright with the installed Chrome). `-- --slow-network` gives the load on Slow 4G. It uses its own account, `speed-check@test.com`, and makes it the first time.
- `npm run test:flows` (after `npm run build`, with the API on): the main flows in Chrome on a phone screen (`e2e/main-flows.js`, Node's test runner and Playwright): register, start a household, join with the code, log, Undo, delete both accounts. Each run makes 2 `flow-*@test.com` accounts and deletes them, also after a failed run. A delete archives the account, so `chorelog_dev` keeps 2 archived accounts and a closed household per run. CI runs it in the `flows` job. The sign-up limit allows about 5 runs in 15 minutes.

### Structure
- `src/api.js`: every API call. Adds the token, reads the JSON, turns every failure into an `ApiError` with a status (0 when the server can't be reached).
- `src/joinLink.js` builds the invite link and keeps the code through login and registration. `StartPage` fills the field and waits for Join. In `src/household/`, `InviteSection` loads the code (`/group`, admins only) and shows it with "Copy the code" and "Copy the link" (`src/components/CopyButton.jsx`), and the link as a QR code and text behind a "Show QR code" button (`InviteQr`, `QrCode`).
- `public/manifest.webmanifest` sets the Home Screen name, launch path and standalone mode. `index.html` links the manifest, the favicons and the Apple icon. The favicons and app icons are the logo, `src/assets/logo-large.webp` (made by `scripts/cut-art.js`): run `node scripts/make-icons.js` in `frontend/` after a change to it.
- `src/auth/`: `AuthProvider` holds the user, `useAuth` reads it, `guards.jsx` has the route guards.
- `src/App.jsx`: the routes, and the loading and "can't reach ChoreLog" screens.
- `src/pages/`: one file per page. `src/components/`: parts that more than one page uses, like the header, `HouseholdLayout`, which puts the tab bar (`BottomNav`) under every page in a household, `ConfirmStep` ("Are you sure?" before a change), and `ErrorMessage` and `StatusMessage` (a message line that is always on the page, so screen readers read each new text). `src/tasks/`: the parts of the tasks page (chore list with the category buttons, log panel, recent logs, the message after a log), the points preview, the time formats and `groupByCategory`. `src/points/`: the points bar on the tasks page, and the pinned paper note (`points-note.css`) that it shares with the points list on the Household page. `src/art/`: `PageArt`, one painted picture from `src/assets/art/` (the cat on Chores, the puppy on Household, a picture on each other page), and the drawings in code with their colors (`drawings.css`): the podium, on the right of the Household page's "Points" heading with its steps on the heading's baseline, with a step for each of the top 3 with points (`podiumPeople.js`) in the place colors (1st gold, 2nd silver, 3rd bronze; a tie shares the color), the cottage and the paw prints. `src/tasks/ChoreArt.jsx`: the painted picture next to each chore category heading of the ready-made lists, and the paw prints only for a pet category (cat, dog or pet in the name). `src/household/`: the parts of the Household page (`MemberList`: each person with points, role and actions, and for the people on the podium the same letters and color in a badge before the name (`src/art/PlaceBadge.jsx`, from `podiumPeople`, so the two never differ); `InviteSection`; `HouseCard`: the cottage, the household name as the page's h1, the time zone, and the pencil that opens one form for both), and `LeaveSection` (in the account settings). `src/profile/`: the parts of the profile page and the account settings. `src/components/icons.jsx`: the line icons on the round icon buttons (`.button-icon`): the pencil (edit), the gear (settings), the arrow back. One icon per meaning; the tab icons are in `BottomNav`. `src/admin/`: the parts of the admin pages (chore fields, options editor, categories, archived chores) and `choreInput.js`, the form checks done in the browser.
- `/household`, tab 2: the house card (the name and time zone come from the user, so they need no load), then everyone's points for the week, the month, all time or a range of days (`GET /group/points?period=range&from=2026-12-01&to=2026-12-07`) with the people and their roles, then the invite code (admins). The tab title is "<name> - Household". `/profile`: your points, place, streak, most logged chores and last logs, and the gear to `/profile/settings`. `/profile/settings` (`AccountSettingsPage`, the Profile tab stays open): your name, email and password, log out and log out everywhere (`src/profile/LogOutButtons.jsx`), leave and delete the account (`src/profile/DeleteAccountSection.jsx`), and the arrow back to the profile. The stats come from `/completions` and the points, worked out in the browser (`src/profile/stats.js`).
- Admin pages, for admins and the owner: `/admin` (Manage: chores, categories, archived chores), `/admin/chores/new`, `/admin/chores/:id`. There is no API route for one task, so the edit page loads `/tasks` and picks it by id.
- `src/useFetch.js`: loads a page's data: `{ data, error, loading, reload }`. `src/auth/roles.js`: `isAdmin(user)`, and `mustHandOver(user, group)` (an owner with others hands over before a leave or a delete). `src/theme.js`: reads and switches light or dark. `src/usePageTitle.js`: sets the tab title and gives the ref for the page's `h1`, which takes the focus after a move to another page.
- `src/index.css`: the colors and fonts (`@theme`), and the shared classes (`.button-primary`, `.button-outline`, `.button-danger`, `.button-icon`, `.choice`, `.field-input`).
- Tests sit next to the file they test. `src/test/setup.js` runs before each test file. `src/test/helpers.jsx` has the test users, the fake API (`mockApi`, `sentBodies`), `renderApp` and `findMessage` (waits for a text in an alert or status line). `e2e/main-flows.js` tests the main flows in Chrome against the API (`npm run test:flows`). `e2e/app-steps.js` holds the browser steps it shares with `scripts/measure-speed.js` (the preview server, the phone screen, register, start a household, log in).

### Rules
- `localStorage` holds only the token and the theme choice (`chorelog.theme`). The user always comes from `GET /auth/me`: at the start, after login, and after create, join and leave. Login and the household routes return a smaller user, or none.
- On a 403, load `/auth/me` again and let the guards redirect (removed, demoted, no household). Do not match on the error text. Also reload when the tab comes back into view.
- On a 401, log out only if the request sent a token, and that token is still the saved one. A wrong password is a 401 too, and a request that was sent before a password change gets 401 with the old token.
- Five guards: logged in, logged out, logged in without a household, in a household, and admin (`RequireAdmin` sends others to `/`). `RequireNoHousehold` lets the owner who just started a household stay on `/start` to share its code (`state.newHousehold`). Show admin and owner UI from `user.role`.
- Load data with `useFetch`, and call `reload()` after each change. Do not patch state: some responses leave out fields.
- `src/tasks/points.js` copies the API's points formula, only for the preview. If the formula changes in `backend/services/completion.js`, change it there too.
- `completedAt`: leave it out for "now" (a time up to 2 minutes ahead counts as now; a phone clock more than 2 minutes fast gets a 400). For a past time, send `new Date(localValue).toISOString()`.
- `api.js` must handle a body that is not JSON (the dev proxy answers when the API is down).
- Forms: the API checks every value, and the app shows the API's error text as it is. In the browser, check only what a person gets wrong by hand. Use HTML attributes for limits (`required`, `maxLength`, `min`). Add a check in code only for what they miss: a name of only spaces, two fields that must match, a missing pick. Why: the answer comes at once, and a wrong try on join or password does not count toward the rate limit. If an API text reads badly, fix the text in the API.
- Accessibility: an alert or status line is always on the page, and only its text changes (`ErrorMessage`, `StatusMessage`). Empty, it is `absolute` so it takes no room; never `hidden` (display: none), which takes it out of the accessibility tree. A busy button uses `aria-disabled` and ignores taps, not `disabled`, which drops the focus. When a focused button goes away, move the focus on. A field that failed a browser check gets `aria-invalid` and `aria-describedby` (FormField `errorId`). Why: the next change would otherwise undo the screen reader work.

### Look
A family whiteboard on the fridge: marker ink on a pale board. In dark mode, the same fridge at night with a night-light: cream on a deep blueberry board, as playful as the light one. The system setting picks the mode until someone uses the sun/moon toggle in the header; `index.html` sets `data-theme` on `<html>` before the page draws, and `src/theme.js` switches it. Shantell Sans for headings and for the names of chores, people and the household. Atkinson Hyperlegible for the rest: small details, times, points and forms (easy for kids to read, and 0/O and 1/l look different). Sticky-note yellow for one thing per page. The board is paper with a fine grain, made in code (`--grain` in `src/index.css`), the same on every page. Small painted pictures, watercolor with a pencil line, give each page some warmth: the ginger cat that stretches by day and sleeps at night on Chores, a golden retriever puppy on Household (sitting by day, asleep at night; the podium stands by the heading), a small picture for each chore category of the ready-made lists, and on the other pages a picture that fits what the page is for, never the same twice. The logo, a clipboard house painted the same way, sits by the name in the header. Each is a WebP in `src/assets/art/` with a clear background, shown by `src/art/PageArt.jsx`: it keeps the picture's room, shows a soft block while it loads or if it fails, and hides it from screen readers.
- A new picture: paint it on flat green (#00ff00), put the PNG in `frontend/art-source/` (not in git), add it to `scripts/cut-art.js` and run `node scripts/cut-art.js`. It cuts the green out and writes the WebP at twice the shown size, and `sizes.json`.
- At night, the pictures get a little less light and a soft shadow (`src/art/page-art.css`), so they sit on the dark board. Only the Chores cat and the puppy have their own night picture.
- A sheet of several pictures in a row, with clear green gaps, is cut into one WebP each (`source`, `parts` and `part` in `cut-art.js`). They keep the sheet's top and bottom, so they keep their sizes next to each other.
- The podium, the cottage and the paw prints stay SVGs in code, with the colors in `src/art/drawings.css` (a day and a night value each).
- Use the color names from `src/index.css` (`bg-board`, `bg-paper`, `text-ink`, `text-muted`, `bg-marker` with `text-on-marker`, `bg-sticky` with `text-on-sticky`), never fixed colors like `bg-white`. Each name has a light and a dark value.
- A new color pair needs WCAG AA contrast in both modes: 4.5:1 for text, 3:1 for borders and icons.
- `index.html` has `<meta name="darkreader-lock">`, so Dark Reader leaves the app alone.

### Traps
- Vitest 5 can fail every file with "failed to find the current suite" at the `afterEach` in `src/test/setup.js`. On 2026-12-08 it failed 3 runs in a row from Git Bash, and the same code passed at once from PowerShell (same Node, same folder). Exact cause unknown. Run the frontend tests from PowerShell.
- After two quick edits to one file, the Vite dev server can keep a half-old copy: the page is blank and the console says "X is not defined" for a new import. Seen twice on 2026-12-08. Run `touch` on the file, then reload.
- On Windows, stopping `npm start` or `npm run dev` can leave `node` running on the port. Stop that process too.
