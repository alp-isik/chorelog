# ChoreLog

A household chore tracker for a phone and a computer: people log the chores they do and earn points. `backend/` is the REST API (Express 5, MySQL with Sequelize 6), `frontend/` the React app.

One name for each thing, from the screen to the database: household, chore, log, note, category. Never "group", "task", "completion" or "comment" for one of them. A name on the list of a chore is an `option` in the code. On the screen never say "option": it is "the list", a "name" on it, a "kind" of dinner, or "pick one".

## Read before you change

| You change | Read |
| --- | --- |
| Anything, to find it | [docs/structure.md](docs/structure.md): the map of the code, and how a login works |
| A rule of the app or the API | [docs/decisions.md](docs/decisions.md): decided on purpose. Don't "fix" these without asking |
| Colors, buttons, pictures, icons | [docs/look.md](docs/look.md) |
| An endpoint | [docs/api.md](docs/api.md) |
| Code that [docs/understand.md](docs/understand.md) shows, the way of one log | That page. Its code fills itself (`npm run understand` in `frontend/` does it now), but not the words around it: correct them |
| How it starts, every command, Docker | [docs/setup.md](docs/setup.md) |

What comes next: [PLAN.md](PLAN.md). What was done: [devlog/README.md](devlog/README.md). When the app changes, change its page in `docs/` in the same commit, also [docs/features.md](docs/features.md), and `demo-pages.json` when a page is added, moved or removed.

## Tests

- The test names say what each feature is meant to do. When behaviour changes, change or add the test in the same commit.
- **API:** one file per feature in `backend/tests/`. Each test makes its own users with `helpers.js`: `newAccount()` is in no household, `newUser()` owns a new one (Europe/Oslo), `newMemberOf(owner)` has joined it. `createChore` and `logChore` make a chore and log it, `logLongAgo` for a day over 30 days back. `as(user).post("/api/...")` sends a request as that user. The limits are off (`RATE_LIMITS=off`), except in the two tests of the limits.
- **App:** `src/test/helpers.jsx` has the test users, the fake API and `renderApp`. A page sets its title and focus just after it draws, so a test waits for them.
- **Two faces:** the page of a phone, and from 64 rem that of a computer. In `src/`, a part that asks `useIsWide` has a test on both: `onAComputer()` of the test helpers, before `renderApp` (a test that says nothing is on a phone). What only the styles change cannot be seen in jsdom: that goes in the flows.
- **The main flows** (`npm run test:flows`, or `test:flows:phone` and `test:flows:computer`): what a person does stands once, in `e2e/main-flows.js`, and runs on both. What only one has goes in `e2e/phone.js` or `e2e/computer.js`, and what differs in a step in `e2e/app-steps.js`. Press with `press()`: it is a finger on the phone and the mouse on a computer. Start the API with `RATE_LIMITS=off`, or run one face at a time.
- The flows press faster than a person: `waitOutSecondTap` waits where a button comes under the last press.
- **Words of a dinner:** add a real dish to `tests/dinnerWords.test.js` before you add a word to `data/dinnerKinds.js`.
- **The README pictures** have a fixed time (`NOW`), so they change only with the app. The GitHub profile shows `docs/screenshot.webp` and `docs/household.webp`: keep the names and the shape.

## API rules

Controllers read the request, call a service and answer. The rules live in the services, which throw `AppError`. Only `health`, which has no rules of its own, does its work in the controller. Errors go to `errorHandler.js` by themselves, so there is no `try/catch` for them.

- The login is only in its cookie: never put the token in an answer or a log. A GET never changes anything, as `ownSite.js` checks only the other methods.
- Every query is limited to the user's household (`req.user.householdId`). Routes check access with `requireHousehold`, `requireAdmin` (owner or admin) and `requireOwner`.
- No real person may get into a trial, or its delete takes their account (`services/trial.js`). A new route that changes a login, or who is in a household, gets `refuseTrial`.
- `passwordHash` and `resetTokenHash` are left out of every query. Only `User.scope("withPassword")` has them. Login checks a password also for an unknown email (`NO_ACCOUNT_HASH`), so both answers take the same time.
- What a request makes the API store or send about a person stands on the privacy page (`frontend/src/pages/PrivacyPage.jsx`): change its line in the same commit.
- **Locks.** Every change to who is in a household, to a role or a color, and every edit of a chore, its options or a category runs in a transaction that first locks the household row by its id (`services/householdLocks.js`), then reads the acting user again under the lock. Where the change does not write that user's row, this second lock is shared, as the one that MySQL takes for the foreign key of a new log: a full one could deadlock with a log by the same person. Two households at once: the lowest id first (`lockHouseholds`), or two people who swap homes deadlock. By id only: locking through the invite code index deadlocked with a leave.
- Inside such a transaction, take every lock before the first plain read. That read fixes what the transaction sees, so it would miss a row that was saved while it waited for a later lock (`deleteOption` in `services/choreOption.js`).
- A household can be gone since the login check: the last person left it, or a trial ended. Read its row with `findHousehold`, never `Household.findByPk`.
- Give every query in a transaction the `transaction`. Without it, the query waits for a second connection, and a few changes at once freeze the API.
- Count a period in days of the household's zone with Luxon, never in milliseconds: a day with a clock change has 23 or 25 hours.
- A change of a model that touches its table needs a migration in the same commit ([how](docs/setup.md#the-tables)). `tests/migrations.test.js` fails without it.
- Declare a unique column as a named index in the model's `indexes`, never `unique: true`: `errorHandler.js` finds its text by that name.
- A foreign key has another name in each database (`chores_ibfk_1`, `chores_ibfk_410`). A migration that drops one looks its name up by the column.
- One foreign key has a name of its own, `options_of_chore`. MySQL takes the rows of a deleted chore along in the order of these names, and its logs must go before its options, or the delete fails.

## App rules

React 19 with Vite, React Router, Tailwind CSS 4, plain JavaScript and `fetch`.

**Loading and saving**

- Load data with `useFetch` (the people with `useHousehold`), and call `reload()` after each change. A page starts with its last answer (`lastAnswers.js`). After a save this is old data, and `changing` is on until the new data is there: wrap what shows it in `Reloading`. Do not patch state: some answers leave out fields. One exception: `useLogPages` takes a removed log out of its list and puts a new one in, because a reload would load each page behind "Show more" again.
- A new log goes through `sendLog` (`chores/sendLog.js`), a new chore through `postOnce`, an edit sends `changedFields`, and a form or button in a household saves with `useSave`.
- The app stops a request after 15 seconds, but the API may have done it. So a second try of every save must be safe: the same end result, or a clear message and fresh data.
- A 404 on a change means it is gone already: say the API's text, take it off the screen and load again. After any other error, load again too when the change may be saved.
- A save closes its form and says it at the top ("Saved Dishes."): one message line for the whole app (`useMessages`). An error shows where the tap was, and at the top when the person went on (`tellIfGone`).
- Everything that says points, a winner, a prize or a streak asks `useShowsPoints()` first (`points/pointsShown.js`): a household can hide them. `pointsHidden.test.jsx` opens every page and looks for the words.
- Hold that error with `useActionError()` and set it with `actionError(error)`: one about a lost connection goes away by itself when the phone is online again. Only a log with no answer stays, until the API has it or refuses it (`chores/notLogged.js`). Never guess from the list that it was saved.
- `doneAt`: leave it out for today. For an earlier day, send `noonIn(day, timeZone)`. A log that moves sends only its `day` (`PATCH /api/logs/:id`).
- The points formula, the limits of a log (10 in one, 30 days back) and the 30 days to remove one or change its day are in the API and in the app (`chorePoints.js`, `logInput.js`, `canRemove.js`). Change them together. `chorePoints.test.js` compares only the formula and the 10. How long a name, a note, a code and a password can be stands in `utils/limits.js` of the API and `api/limits.js` of the app, and `limits.test.js` compares the two.
- `request.js` must handle a body that is not JSON: the dev proxy answers when the API is down.
- On a 403, do not match on the error text: load the user again and let the guards redirect.

**Forms**

- The API checks every value, and the app shows its error text as it is. If a text reads badly, fix it in the API.
- Every form is a `Form`: it turns the browser's own bubble off, runs `check()` before the send, and moves the focus to the first wrong field. `required` stays on the fields for a screen reader, and `maxLength` stops the typing.
- In the browser, check only what a person gets wrong by hand: an empty field, an email with no @, a password that is too short or too long, two fields that must match, a missing pick. The answer comes at once, and a wrong try does not count toward the limit on guessing. The words show under the field: `check()` of the `Form` returns `{ field, text }`, or a list of them to show all at once, with `field` and `error` on `FormField`. They go when the field is right again, or, for a refusal of the API, when it changes.
- What the API refuses in an account form goes under its field with `accountProblem(error, fields)` (`auth/accountChecks.js`), as the API sends only a text.
- Points are a text field with the number keys (`inputMode="numeric"`): a number field turns "1,5" into 15.

**Buttons and screen readers**

- No part needs its own pause for a double tap: `src/browser/secondTap.js` ignores a second tap on what just changed. Only the check of a row waits 1 second after a log.
- Show admin and owner buttons from `user.role`. Hide what needs an account when `user.household.trialEndsAt` is set.
- An alert or status line is always on the page, and only its text changes (`ErrorMessage`, `StatusMessage`). Empty, it is `absolute` so it takes no room; never `hidden`, which takes it out of the accessibility tree.
- A busy button uses `aria-disabled` and ignores taps, not `disabled`, which drops the focus. When a focused button goes away, move the focus on.
- A field that failed a check in the browser gets `aria-invalid` and `aria-describedby` (`FormField` does it).
- Everything fits a 320 px screen and 200% text without sideways scrolling, and nothing jumps when data loads.

## Traps

- Two files in one folder whose names differ only in case and ending (`Prizes.jsx` and `prizes.js`): on Windows, an import of `./Prizes` finds the other one. Give them different names.
- Vitest fails every file with "failed to find the current suite" when the folder path starts with a small `c:`, as some terminals give it. Run the tests from a path with `C:`.
- After two quick edits to one file, the Vite dev server can keep a half-old copy: the page is blank and the console says "X is not defined" for a new import. Run `touch` on the file, then reload.
- On Windows, stopping `npm start` or `npm run dev` can leave `node` running on the port. Stop that process too.
