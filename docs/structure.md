# Where things are

`backend/` holds the API, `frontend/` the React app, and `docs/` the long docs and the README pictures.

The app and the API have other words for a few things:

| In the app | In the API and the database |
| --- | --- |
| household | group |
| chore | task |
| a name on the list of a chore, like "Push" | option |
| a log | completion |
| the points of a chore | `basePoints`, before the priority counts |

## Backend

A request goes through these layers: `server.js` > `app.js` > `routes/` > `middleware/auth.js` > `controllers/` > `services/` > `models/` > MySQL.

| Folder or file | What it holds |
| --- | --- |
| `app.js` | The Express app. The tests load it without opening a port. |
| `server.js` | Connects to the database and starts the app. |
| `config/` | Reads `.env` and sets up the database connection. |
| `routes/` | The endpoints, with the auth and admin checks. |
| `middleware/` | The token, role and id checks, the rate limits, and the error handler. |
| `controllers/` | Read the request, call a service, and send the response. |
| `services/` | The rules and their queries, one file per job: the account (`account.js`), the household with its people, colors and locks (`group.js`, `members.js`, `colors.js`, `groupLocks.js`), chores and the names on their lists (`task.js`, `taskOption.js`, `dinnerKinds.js`), logging (`completion.js`, `completionList.js`, `lastLogs.js`), and the numbers: the points and the top chores (`points.js`), the streaks (`streaks.js`), the winners of the past months (`winners.js`), how often (`stats.js`, `countTimes.js`), and the days they count (`period.js`, `householdDays.js`). |
| `data/` | The fixed lists: the ready-made chore lists, the kinds of dinner, the colors of the people, and the names of the category pictures. |
| `scripts/` | `loadChores.js`: loads a chore list into a household. `emptyDatabase.js`: makes and empties the database of the tests or of the README pictures. `readmeApi.js`: the API for the README pictures. |
| `models/` | The Sequelize models and how they link. |
| `utils/` | The token maker, the whole-number check for ids and amounts, the check for option names, the role check, the points formula with the most times one log can count (`logPoints.js`), how the app shows someone who left, the invite codes, and `AppError`, an error with an HTTP status. |
| `tests/` | One Jest and Supertest file per feature, and the test database setup. |
| `requests/` | Requests to try by hand in VS Code. |

### Good to know

- **Start.** `app.js` builds the app and `server.js` starts it, so the tests can load the app without opening a port. `config/env.js` stops the server at the start if a value is missing. `config/mysqlAuth.js` lets mysql2 log in to MySQL 8 without TLS, for a database on localhost, or on a private network when `DB_PRIVATE_NETWORK=true` (set in `docker-compose.yml`). CORS is on only when `.env` has `CORS_ORIGIN`.
- **Models.** Names are PascalCase (`TaskOption`), tables lowercase snake_case plural (`task_options`), set with `tableName`. `models/index.js` defines all relationships and adds the foreign keys. `models/fields.js` holds the column rules that more than one model uses: `nameField` (text, trimmed, not blank) for names, labels and usernames, `pointsField` (a whole number from 0 to `MAX_POINTS`, 100, never a list), and `requestIdField`, which `hideRequestId` keeps out of every answer.
- **The list of chores** (`GET /tasks`, `services/lastLogs.js`) adds to each task `lastLoggedAt`, `lastLoggedBy` and `timesToday`, how often the household did it since midnight in its own zone (an amount of 3 counts as 3), and `myLogToday`, the last log of today by the person who asks. Each option has `timesLately`, how often it was picked in the last 90 days: the log sheet shows the ones used most first. One grouped query reads the last logs (the index `task_completions_last_log`), and one more the last log of each task with all logs of today.
- **Sums in SQL.** `countTimes` adds up the amounts of the logs per key (a person, a chore, a day), and every number of the points, the winners, the streaks and the stats goes through it. `countPoints` in `services/points.js` turns its sums into points, so a year of logs is a few thousand sums, not every log.
- **The day of a log in SQL** (`services/householdDays.js`). MySQL does not know "Europe/Oslo", so Luxon finds the clock changes from the first log to now, and the query gets them as minutes to add. The streaks group by the day, the winners by the month. The streak rule is only in `services/streaks.js`: the app shows the numbers it gets.
- **Stats** (`services/stats.js`) are summed in SQL. `previous.times` is the total of the period before, and `previous` is null when the household has no log before the period, so a new home sees no comparison.
- **Two lists of logs are paged**, 30 at a time: `/api/completions/page` (everyone, or `userId`) and `/api/tasks/:taskId/completions`. The order is `completedAt`, then `id`, newest first, and `after` is the place of the last log (`<completedAt>_<id>`), so an undo or a new log in between never skips or repeats one. `GET /api/completions` is not paged: Chores asks for 30 days.
- **Errors.** Services throw `AppError` (`throw new AppError(400, "...")`), because they have no `res`. `middleware/errorHandler.js` formats every error: `AppError`, duplicate values (409), failed validation or a value MySQL refuses (400), broken JSON (400), a body over 100 KB (413), database down (503), anything else (500, logged; of a database error only its text, because it also holds the values of the query). An unknown route gets a JSON 404 from `app.js`. Express 5 forwards errors from async handlers to it, so controllers have no `try/catch`.
- **Rate limits** (`middleware/rateLimits.js`). The guess limits are 10 failed tries per 15 minutes, each route its own counter: `loginLimit` per address and email, and `joinLimit`, `passwordLimit`, `emailLimit` and `deleteLimit` per user, so one person's wrong tries never lock out another. `inviteLimit` (the name behind a code, no login) is per address. `loginAddressLimit` is 50 failed logins per 15 minutes per address, so one address can't try a few passwords on many emails. It runs after `loginLimit`, so tries that `loginLimit` blocks don't count. `signupLimit` is for register, per address, and `apiLimit` is 300 a minute per address on all of `/api`.
- **Small helpers.** `middleware/checkId.js` refuses an id in the URL that is not a whole number from 1 up (`router.param`). `utils/wholeNumber.js` reads whole numbers from a number or a text like "5". `utils/optionLabels.js` refuses a second option with the same name on one chore. `data/personColors.js` is the one list of the 8 colors, and picks the one for a new person. `data/dinnerKinds.js` holds the 15 kinds of dinner, and the words that put a dish under one (`kindKeyOf`).
- **Scripts.** `readmeApi.js` runs on its own database, `chorelog_readme`. Its clock stands still at the moment it gets, and its invite code is always the same.
- **Health.** `/api/health` is public and reports status, version, uptime and whether the database answers (503 if not).

## Frontend

What each page and part does, and the small rules behind it: [frontend.md](frontend.md). The colors and the pictures: [look.md](look.md).

Paths in this part are inside `frontend/`. A test sits next to the file it tests.

| Folder or file | What it holds |
| --- | --- |
| `src/main.jsx`, `src/App.jsx` | The start of the app, and the routes. |
| `src/index.css` | The colors, the fonts, and the classes that many parts share, like the buttons. |
| `src/pages/` | One file per page. |
| **The parts of one page or one feature** | |
| `src/auth/` | Who is logged in (`AuthProvider`, `useAuth`), the route guards, the roles, and the frame of the login and register pages. |
| `src/start/` | The page for someone with no household: start one, or join with a code. |
| `src/invite/` | Inviting someone: the button, its sheet with the link and the code, sharing them, and reading a code from a link. |
| `src/chores/` | The Chores page: the list, a row with its Log and Undo buttons, "Show", the search, "Your usual", and what a chore is worth. |
| `src/logsheet/` | The sheet behind the check and "⋯": the names to pick, the amount, the note and the day, and the pencil for one name. |
| `src/admin/` | Edit mode on the Chores page: the edit list, the sheet with the chore forms, categories and the chooser for their picture, archived chores, and the form checks. |
| `src/categories/` | A category: its heading, its picture (`categoryLibrary.js` has all of them), and the chores in groups. |
| `src/points/` | The points note on the Chores page, the period they share, and the parts of the Points page: the list, the streak with its prizes, the sheet of a person, the past winners. |
| `src/household/` | The People page: you with your color, everyone at home with their role, and the actions on them. |
| `src/stats/` | How often each chore was done, and the page of one chore. |
| `src/logbook/` | The list of logs by day, with Remove in edit mode, its paging, and the words of a log. |
| `src/settings/` | The settings: your account, the household's name and time zone, and leaving. |
| **What every page uses** | |
| `src/layout/` | The frame around a page: the header, the tab bar, the heading with the arrow back, the light/dark button. |
| `src/components/` | Building blocks: a sheet, a form field, a confirm step, edit mode, the icons. |
| `src/messages/` | What the app says: the message at the top, an error line, a status line, "did not load". |
| `src/api/` | The calls to the API: `request.js` sends every one, `useFetch.js` loads the data of a page, `useSave.js` runs a save, `postOnce.js` keeps a second try from saving twice. |
| `src/browser/` | What the app does with the browser: the page title and focus, light or dark, the scroll after Back, what the phone remembers, the second tap of a double tap. |
| `src/people/` | A person's color and letters, the bar with each person's share, and the buttons that pick a person. |
| `src/period/` | The choice of a period: a heading with a list, and two date fields. |
| `src/time/` | Days and times in the household's time zone, also in words. |
| **Pictures** | |
| `src/assets/` | The painted pictures, in folders by what they are: `categories/`, `cats/`, `logo/` and `pages/`. `sizes.json` has the size of each. |
| `src/art/` | The part that shows a painted picture, and the small drawings in code: the podium, the rosettes of the prizes and the paw prints. |
| **Tests and tools** | |
| `src/test/` | Test setup and helpers. |
| `e2e/` | The main flows in Chrome (`npm run test:flows`), and the browser steps they share with the speed check and the README pictures. |
| `scripts/` | `measure-speed.js`: the speed check on a slow phone (`npm run speed`). `make-icons.js`: makes the favicons and app icons from the logo (`node scripts/make-icons.js`). `cut-art.js`: cuts the painted pictures out of their green background. `readme-pictures.js`: takes the README pictures of the household in `readme-household.js` (`npm run readme:pictures`). |
| `public/` | The favicons and app icons, made from the logo, and `manifest.webmanifest`: the name, colors and icons for "Add to Home Screen". |
