# ChoreLog

A household chore tracker. Members of a household log the chores they do and earn points. `backend/` is the REST API (Express 5, MySQL with Sequelize 6), `frontend/` the React app, made for phones.

The API has other words than the app: a household is a `group`, a chore a `task`, a name on its list an `option`, a log a `completion`. Words for people: never "option" in the app. It is "the list", a "name" on it, a "kind" of dinner, or "pick one".

## Read before you change

| You change | Read |
| --- | --- |
| Anything, to find it | [docs/structure.md](docs/structure.md): the map of the folders, and how the API's parts work |
| A rule of the API, points, options, roles, households | [docs/decisions.md](docs/decisions.md): decided on purpose. Don't "fix" these without asking |
| A page or a shared part of the app | [docs/frontend.md](docs/frontend.md) |
| Colors, pictures, icons | [docs/look.md](docs/look.md) |
| An endpoint | [docs/api.md](docs/api.md) |
| Setup, tests, Docker | [docs/setup.md](docs/setup.md) |

What comes next: [PLAN.md](PLAN.md), also the decisions about the pages, with why. What was done, and when: [devlog/README.md](devlog/README.md). When something in `docs/` changes, change its file in the same commit: also `docs/features.md`, and `demo-pages.json` when a page is added, moved or removed. The README stays short: what the app is, its pictures and how to run it.

## Commands

Run both: the VS Code task "Demo" (Ctrl+Shift+B).

In `backend/`:

- `npm run dev` restarts on a change. `npm start` does not: restart it after a backend change.
- `npm test`: Jest and Supertest. Needs MySQL running, not the server. It uses only its own database, `chorelog_test`, emptied at the start of every run.
- `npm run lint` (oxlint), `npm run format` (Prettier).
- `npm run load-chores`: see `docs/setup.md`.
- Requests to try by hand: `requests/*.http`. Run the SETUP requests of a file first.
- `chorelog_dev` holds throwaway test data. To start clean, register a new account and create a household.

In `frontend/`:

- `npm run dev`: port 5173, open to the local network for phones. It sends every `/api` call to the API on port 3000.
- `npm test`: Vitest and Testing Library with a fake `fetch`. Needs no API or database.
- `npm run lint`, `npm run format`, `npm run build`.
- `npm run test:flows` (after `npm run build`, with the API on): the main flows in Chrome on a phone screen. Each run makes 2 `flow-*@test.com` accounts and deletes them, and the sign-up limit allows about 5 runs in 15 minutes. The script taps faster than a person: `waitOutSecondTap` in `e2e/app-steps.js` waits where a button comes under the last tap.
- `npm run speed` (after `npm run build`, with the API on): the load and the slowest frames on a slow phone. `-- --slow-network` gives the load on Slow 4G. It uses its own account, `speed-check@test.com`.
- `npm run readme:pictures`: takes the 4 README pictures again, after a change to the look. Needs only MySQL and `backend/.env`. The time is always `NOW`, so a picture changes only with the app. The GitHub profile shows `screenshot.webp` and `household.webp` by name: keep the names and the shape.

CI (`.github/workflows/ci.yml`) runs lint, format check, tests, build and the main flows.

## Tests

- The test names say what each feature is meant to do. When behaviour changes, change or add the test in the same commit, and run `npm test` before it.
- API: one file per feature in `backend/tests/`. Each test makes its own users with `tests/helpers.js`, so no test depends on another: `newAccount()` is in no household, `newUser()` owns a new household (time zone Europe/Oslo), `newMemberOf(owner)` has joined it. `createTask` and `complete` make a task and log it. `as(user).post("/api/...")` sends a request as that user.
- The tests run with `RATE_LIMITS=off`. `rateLimits.test.js` and `loginAddressLimit.test.js` turn the limits on.
- App: a test sits next to the file it tests. `src/test/helpers.jsx` has the test users, the fake API and `renderApp`.
- `scripts/emptyDatabase.js` only wipes `chorelog_test` and `chorelog_readme`.
- `tests/dinnerWords.test.js` has real dinners from many kitchens: add one there before you add a word to `data/dinnerKinds.js`.

## API rules

A request goes `server.js` > `app.js` > `routes/` > `middleware/auth.js` > `controllers/` > `services/` > `models/`. Controllers read the request, call a service and answer. The rules live in services, which throw `AppError`. Only `category` and `health`, which have no rules of their own, talk to the models from the controller.

- Every query is limited to the user's group (`req.user.groupId`).
- `role` and `groupId` are read fresh from the database in `verifyToken`. The token holds only the user id and `tokenVersion`. A password change raises `tokenVersion`, so every older token gets 401, and sends a new token to the phone that made the change. `POST /auth/logout-everywhere` raises it too and sends none.
- Routes check access with `requireGroup`, `requireAdmin` (owner or admin) and `requireOwner`.
- `GET /api/group/invite/:code` is the only route of a household without a login. It gives the household's name and nothing else.
- Login checks the password also for an unknown email, against `NO_ACCOUNT_HASH` in `services/account.js`, so both answers take the same time. Every hash uses `HASH_COST`. An email with other accents is another email.
- `passwordHash` is left out of every query. Only `User.scope("withPassword")` has it.
- **Locks.** Every change to who is in a household, to a role or a color, and every edit of a chore or its options runs in a transaction that first locks the household row by its id (`services/groupLocks.js`), then reads the acting user again under the lock. Where the change does not write that user's row, this second lock is shared: a full one deadlocks with a log by the same person. By id only: locking through the invite code index deadlocked with a leave.
- Inside such a transaction, take every lock before the first plain read. That read fixes what the transaction sees, so it would miss a row that was saved while it waited for a later lock (`deleteOption` in `services/taskOption.js`).
- Give every query in a transaction the `transaction`. Without it, the query waits for a second connection, and a few changes at once freeze the API.
- Count a period in days of the household's zone with Luxon, never in milliseconds: a day with a clock change has 23 or 25 hours.
- Declare a unique column as a named index in the model's `indexes`, never `unique: true`. With `sync({ alter: true })`, `unique: true` adds another copy of the index on every start (MySQL allows 64 per table).
- `.env` holds secrets and is never committed. `.env.example` lists the variables.

The decisions behind the data, in short (all in `docs/decisions.md`): points are never stored, but worked out on each read. The app trusts people: no cooldowns. A log for an earlier day has a day, not a time, stored as noon in the household's zone. Every moment is in UTC, and a day is the household's day. What was logged is archived, never deleted. A household has exactly one owner. A person's color is theirs alone. Two tries with one `requestId` are one log.

## App rules

React 19 with Vite, React Router, Tailwind CSS 4, plain JavaScript and `fetch`. No TypeScript, axios or React Query (decision in PLAN.md).

**Loading and saving**

- Load data with `useFetch`, and call `reload()` after each change. Do not patch state: some responses leave out fields. One exception: `useLogPages` takes a removed log out of its list, because a reload would close the pages that were opened with "Show more".
- A new log or chore goes through `postOnce`, an edit sends `changedFields`, and a form or button in a household saves with `useSave`. Its error is `{ text, field }`, with `field` only when a check in the browser found it.
- The app stops a request after 15 seconds, but the API may have done it. So a second try of every save must be safe: the same end result, or a clear message and fresh data.
- A 404 on a change means it is gone already: say the API's text, take it off the screen and load again. After any other error, load again too when the change may be saved.
- A save closes its form and says it at the top ("Saved Dishes."): one message line for the whole app (`useMessages`). An error shows where the tap was. `useSave` also tells a person who went on (`tellIfGone`). A slow save closes only its own sheet.
- `completedAt`: leave it out for today, so a phone clock that is wrong does not matter. For an earlier day, send `noonIn(day, timeZone)`.
- `src/chores/chorePoints.js` copies the API's points formula for the preview, and `src/logsheet/logInput.js` the most times one log can count. Change them together with `backend/utils/logPoints.js`: `chorePoints.test.js` fails when they differ.
- `src/api/request.js` must handle a body that is not JSON (the dev proxy answers when the API is down).
- Login: the user always comes from `GET /auth/me`. On a 403, load it again and let the guards redirect: do not match on the error text. On a 401, end the login only if the saved token is still the one that was sent. More: `docs/frontend.md`, "Login and tokens".

**Forms**

- The API checks every value, and the app shows its error text as it is. If a text reads badly, fix it in the API.
- In the browser, check only what a person gets wrong by hand. Use HTML attributes for limits (`required`, `maxLength`, `min`). Add a check in code only for what they miss: a name of only spaces, two fields that must match, a missing pick. Why: the answer comes at once, and a wrong try does not count toward the rate limit.
- Points are a text field with the number keys (`inputMode="numeric"`): a number field turns "1,5" into 15.

**Buttons and taps**

- A second tap within half a second on about the same spot (48 px) is ignored when what is under the finger changed (`src/browser/secondTap.js`). So no part needs its own timer. Clicks from the keyboard (`detail` 0) always count.
- A small button that an icon says as well shows only the icon (`.button-icon`, round), with the word in `aria-label` and as the `title`. A main action, a confirm step and a word that no icon says clearly ("Bring back") keep the word.
- One icon per meaning: the trash can deletes and removes, the cross only closes, the magnifying glass searches.
- Show admin and owner UI from `user.role`.

**Accessibility**

- An alert or status line is always on the page, and only its text changes (`ErrorMessage`, `StatusMessage`). Empty, it is `absolute` so it takes no room; never `hidden`, which takes it out of the accessibility tree.
- A busy button uses `aria-disabled` and ignores taps, not `disabled`, which drops the focus. When a focused button goes away, move the focus on.
- A field that failed a browser check gets `aria-invalid` and `aria-describedby` (`errorId` of FormField).

**Look**

- Use the color names of `src/index.css`, never fixed colors like `bg-white`. A new pair needs 4.5:1 for text and 3:1 for borders and icons, by day and by night. The colors of the people are only for people.
- Everything fits a 320 px screen and 200% text without sideways scrolling, and nothing jumps when data loads.

## Traps

- Two files in one folder whose names differ only in case and ending (`Prizes.jsx` and `prizes.js`): on Windows, an import of `./Prizes` finds the other one. Give them different names.
- No folder with the name `logs` in `src/`: `frontend/.gitignore` ignores it, so git, oxlint and Tailwind (its classes get no CSS) all skip the files in it without a word. That is why the list of logs is in `src/logbook/`.
- Vitest fails every file with "failed to find the current suite" when the folder path starts with a small `c:`, as some terminals give it. Run the tests from a path with `C:`.
- After two quick edits to one file, the Vite dev server can keep a half-old copy: the page is blank and the console says "X is not defined" for a new import. Run `touch` on the file, then reload.
- On Windows, stopping `npm start` or `npm run dev` can leave `node` running on the port. Stop that process too.
- `sync({ alter: true })` stays for development. Before a real deploy, replace it with migrations.
