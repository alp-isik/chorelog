# ChoreLog

[![CI](https://github.com/alp-isik/chorelog/actions/workflows/ci.yml/badge.svg)](https://github.com/alp-isik/chorelog/actions/workflows/ci.yml)

A web app for phones that tracks a household's chores. Everyone logs the chores they do and earns points for them, and the household sees who did what. A React app on a REST API (Express and MySQL).

![The chores page on a phone, in light and dark mode](docs/screenshot.webp)

## Why

ChoreLog is built for our own home. It is a rebuild of an older PHP chore app from our household, made for a phone in one hand: one tap logs a chore.

## In the app

- **Log a chore with one tap.** The "⋯" button next to a chore opens a sheet for an amount, a note, or yesterday or an earlier day. The button says the day when it is not today ("Log it for yesterday, +4 pts"). Undo shows in the row for 8 seconds after a log. A tap on the name of a chore opens its page.
- **See what is done already.** A chore that was done today says who did it last, when, and how often ("You, 18:16 2× today"), so you know if the dog got its evening food. When two people log the same chore, the message says so ("Maya did it too, at 18:20"). An open page loads its data again when you come back to the app.
- **Nothing twice, nothing lost.** A double tap logs once. After a lost connection, a second try does not log it twice. With no answer after 15 seconds, the app says so. Two admins can edit one chore at the same time. A sheet with typed text asks before it closes, also with the phone's Back.
- **Pick one, also in one tap.** "Log" on a chore with options (Push, Pull, Legs) opens a sheet: one tap on an option logs it. They keep the order they were made in, and a long list has "Recent" on top and a search. A chore can let everyone add to its list, like a new dish for "Make dinner": type a name to add and log it in one step, or log it with no name.
- **Things that are only counted**, like the gym: a chore worth 0 points shows "Just counted".
- **Search** the chores, their options and the categories. With no match, an admin adds the chore from there, and a member reads who can. **Your usual chores on top**: the 6 you log most often, each in the same place from visit to visit. **Not done in a while** puts the chore that waited longest first.
- **Household page:** the household's name and time zone (admins edit both), then everyone's points for all time, this month, this week, last week or any range of days, with the people and their roles, and last the invite code. The note on Chores shows the points of this week, this month or all time, as you pick. Each page opens on the period that you picked last on this phone.
- **Stats:** what everyone did, day by day, or one person's logs. Your own log has Undo for 24 hours. After that, you can still remove it for 30 days, and an admin can remove the logs of others. So a log on the wrong day can be fixed: remove it, and log it again on the right day.
- **How often**, one tap from Stats: how often each chore was done, by everyone or by one person, in all time, this year, month or week, last week or any range of days. Each bar is split in the colors of the people who did the chore. A line compares the total with the period before, once there are logs before it. A log with an amount of 3 counts as 3.
- **Your own color.** Pick one of 8 in the account settings. It is yours in the points, the podium, the bars, the logs and the person buttons, by day and by night. A color that someone in the household has shows their letter, and you can't pick it. Who picks nothing gets a free one.
- **A page per chore:** tap the name of a chore on Chores or on How often. It shows who did it last and who never did, the last 10 days as small squares in the color and letter of the person, each person's share, the options picked most, and every log.
- **Profile:** your streak. The gear opens your account settings: name, color, email, password, log out, leave and delete.
- **Edit the list (admins):** "Edit list" on the Chores page turns each chore into edit and archive buttons, and each category gets rename, delete and "Add a chore". The forms open in a sheet over the list, so the place stays. Chips show the archived chores, the ones with no points, and the ones not done in a while. A new household can start with 18 common chores.
- **Join with a code.** An admin can copy the 8-character code, or share a join link from the phone's share menu. Who opens the link sees whose household it is, and makes an account or logs in. The code is filled in then. The person still taps **Join household**. A code has no vowels, so it can't spell a word. A new code stops the old code and link at once.
- **Light and dark mode**, from the phone's setting or the toggle. The pages fit a 320 px screen and 200% text without sideways scrolling.
- **Full screen from the Home Screen.** "Add to Home Screen" on a phone or a tablet gives ChoreLog its own icon, and it opens without the browser bars.

![The Household page on a phone: the week's points per person, the roles and the invite code, in light and dark mode](docs/household.webp)

## How the API works

- **Accounts and households.** Register, log in and get a JWT. Change your name, email or password (at least 8 characters). A password change logs out your other phones, and "Log out everywhere" logs out all of them. Delete your account with your password: you can no longer log in, your email and your name are removed (so you can register again with the email), and your logs stay in the household. Then create a household, or join one with its invite code. One household at a time.
- **Roles.** A household has one owner, admins and members. Admins manage tasks, categories and members. Only the owner makes admins, and nobody can remove the owner, so a kid who is a member can't take over. The role and the household are read from the database on each request, never trusted from the token.
- **Limits on guessing.** In 15 minutes: 10 wrong logins for one email from one address, 50 from one address, and 10 wrong invite codes or current passwords for one user. Without a login, 10 wrong invite codes from one address. Then the next try must wait (429). Right tries don't count. A login with an unknown email takes as long as one with a wrong password, so the time does not tell which emails have an account. Also limits on new accounts and on all requests, and security headers from `helmet`.
- **Invite codes.** Only admins see the code, and a new code stops the old one at once. A working code gives the name of its household without a login, and nothing else, so the page of an invite link can say "Join Kim and Robin".
- **Household scope.** Every query is limited to the user's own household, so one household never sees another's data.
- **Safe to send twice.** A new log or task can carry a random `requestId`. The same id from the same person gives back the first one, also when both requests come at the same moment.
- **Safe at the same moment.** Joins, leaves, removals, role changes and color picks on one household run one after the other. So a household never ends up without an owner, and two people never get the same color.
- **One color per person.** Everyone in a household has one of 8 colors: the first free one, until they pick another. A color that someone else has is refused (409). A leave makes it free again. With more than 8 people, a new person gets the one that the fewest people have.
- **Tasks and categories.** Tasks have base points (0 to 100) and a priority (low, medium or high), and can sit in a category. A task can have options for "pick one" chores, like Push, Pull or Legs, each with its own points (0 to 100) and its own name. A log must pick one, but not where members may add options: a log without a pick gets the task's points.
- **Completions.** A member logs a chore with a quantity (1 to 10), and can log it late with a past time (never a future one). A completion can be removed for 30 days after it was typed in.
- **Starter chores.** A new household can start with 18 common chores in 5 categories. A script loads a ready-made list into a household that exists.
- **Stats in SQL.** MySQL adds up how often each chore was done, and on the page of a chore per person and option (GROUP BY), so a year of logs never goes to the phone. The period before has the same length: this week so far is compared with last week up to the same day and time. With no log before the period, there is nothing to compare.
- **Logs page by page.** 30 logs at a time, newest first. The next page starts after the last log you have, not at a number, so a new log or an undo in between never skips or repeats one.
- **Points totals.** Points per member for all time, this month, this week, last week or a range of days. The week starts on Monday in the household's time zone, so everyone sees the same scoreboard, also when one of them travels.
- **Live points.** Points are never stored. They are calculated on each read: points x priority (1, 2 or 3) x quantity. If an admin changes a task's points, the history follows.
- **Archive, don't delete.** Tasks, options and users are archived so that old completions keep their points. A task can be deleted for good only after it is archived, and only by the owner, who types its name to confirm.
- **Health check.** `GET /api/health` reports the status, the version, the uptime and whether the database answers (503 if it does not).
- **Clear errors.** Every error comes back as JSON with the right status code: 400 for bad input, broken JSON or an id that is not a whole number, 404 for an unknown route, 409 for duplicates, 413 for a body over 100 KB, 503 when the database is down, 500 for the rest.

## Tech stack

- **Backend:** Node.js, Express 5, MySQL with Sequelize 6, JWT and bcryptjs, Luxon, helmet and express-rate-limit, Jest and Supertest.
- **Frontend:** React 19 with Vite, React Router, Tailwind CSS 4, Vitest and React Testing Library, oxlint and Prettier.
- **Build and test:** Docker Compose for the API and MySQL, GitHub Actions for the tests, lint and build.

## Run it

You need Node.js 22.22 or newer (React Router 8 asks for it) and a running MySQL server.

1. Install the packages:

   ```
   cd backend
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in the values:

   | Variable | What it is |
   | --- | --- |
   | `PORT` | The port of the API. Default `3000`. |
   | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | The MySQL connection. `DB_PORT` may be empty: then 3306. Create the database `DB_NAME` first. |
   | `JWT_SECRET` | A long random string that signs the tokens. |
   | `JWT_EXPIRES_IN` | How long a token stays valid, for example `7d`. |
   | `CORS_ORIGIN` | Optional. The frontend's address, when it runs on another host than the API, for example `https://chorelog.example`. Empty: no other site may call the API from a browser. The dev server needs none. |
   | `DB_PRIVATE_NETWORK` | Optional. `true` only when MySQL is on a private network that only the API reaches. Docker Compose sets it. |

   The server stops at the start with a clear message if a value is missing.

3. Start the API:

   ```
   npm run dev     # restarts on each change (nodemon)
   npm start       # plain start
   ```

   The tables are made on the first start.

   To give a household a ready-made chore list: `npm run load-chores -- <email> <starter|home> [--archive-others]`.

4. Run the tests:

   ```
   npm test
   ```

   The tests need MySQL, but not the running server. They use their own database, `chorelog_test`. It is made if it is missing and emptied at the start of each run.

5. Start the frontend in a second terminal, from the repo root, while the API runs:

   ```
   cd frontend
   npm install
   npm run dev
   ```

   Open http://localhost:5173. The dev server sends every `/api` call on to the API on port 3000. If you change `PORT`, change the proxy in `frontend/vite.config.js` too. To open the app on a phone on the same Wi-Fi, use the "Network" address that `npm run dev` prints.

   For a test with two devices, open the Network address on the device that shares the invite too. The link uses the address in that tab. A link with `localhost` points back to the phone that opens it. Use a test household. Share its link only with people you want to invite.

   In VS Code, press Ctrl+Shift+B instead of steps 3 and 5. It runs the "Demo" task: the API and the frontend side by side, and the app opens in the browser.

   Other frontend scripts: `npm test` (Vitest, no API needed), `npm run lint` (oxlint), `npm run format` (Prettier), `npm run build`. `npm run test:flows` (after `npm run build`, with the API on) runs the main flows in Chrome: register, start a household, join it, log, Undo and delete the accounts (the app archives them, so `chorelog_dev` keeps 2 archived accounts and a closed household per run).

To try the API by hand, open the files in `backend/requests/` with the REST Client extension for VS Code.

### Run the API in Docker

With Docker Desktop, the API and its own MySQL run in containers, from `backend/`:

```
docker compose up --build
```

It reads `.env` (step 2) for `DB_NAME`, `DB_PASSWORD` and the JWT values. The API answers on port 3000; stop `npm run dev` first. The database has no port on your PC and keeps its data in the `db_data` volume.

GitHub Actions (`.github/workflows/ci.yml`) runs the backend tests against MySQL, the frontend lint, format check, tests and build, and the main flows in Chrome (`npm run test:flows`) on each pull request and each push to `main` that changes more than docs.

## API

All routes start with `/api`. All of them except register, login, the name behind an invite code and health need the header `Authorization: Bearer <token>`. Categories, tasks and completions also need a household (403 without one).

| Method | Route | Who | What it does |
| --- | --- | --- | --- |
| POST | `/auth/register` | anyone | Make an account (in no household yet) |
| POST | `/auth/login` | anyone | Log in and get a token |
| GET | `/auth/me` | member | Show my account, with my `color` (`null` until my first household) |
| PATCH | `/auth/me` | member | Change my username |
| PATCH | `/auth/password` | member | Change my password: `currentPassword` and `newPassword` (at least 8 characters). Logs out the other phones and returns a new `token` |
| POST | `/auth/logout-everywhere` | member | Log out every phone, this one too: every token of the account stops working (204) |
| PATCH | `/auth/email` | member | Change my email: `email` and `currentPassword` |
| DELETE | `/auth/me` | member | Delete my account: `currentPassword`. Leaves the household first (an owner with others must hand it over). The logs stay, with their points, under the name "Deleted member" |
| POST | `/group` | no household | Create a household and own it. `starterChores: true` adds the common chores |
| GET | `/group/invite/:code` | anyone | The name of the household behind an invite code, for someone with no account yet |
| POST | `/group/join` | no household | Join a household with its invite code |
| GET | `/group` | member | Show the household and its members, with the role and the color of each (the code only for admins) |
| PATCH | `/group` | admin | Rename the household or change its time zone |
| GET | `/group/points?period=week` | member | Points, role and color per member, highest first. `period` is `week` (default), `last-week`, `month`, `all`, or `range` with `from` and `to` (`2026-12-01`, both days included, in the household's time zone, in the years 2000 to 2999) |
| PATCH | `/group/my-color` | member | Pick my color: `color` is `blue`, `green`, `yellow`, `orange`, `pink`, `purple`, `teal` or `brown`. 409 when someone else in the household has it |
| POST | `/group/leave` | member | Leave the household |
| POST | `/group/invite-code` | admin | Make a new invite code |
| DELETE | `/group/members/:id` | admin | Remove a member (only the owner removes an admin) |
| PATCH | `/group/members/:id/role` | owner | Make a member an admin, or the other way |
| POST | `/group/members/:id/make-owner` | owner | Hand the household to another member |
| GET | `/categories` | member | List the categories |
| POST | `/categories` | admin | Add a category |
| PATCH | `/categories/:id` | admin | Rename a category |
| DELETE | `/categories/:id` | admin | Delete a category. Its tasks stay, with no category |
| GET | `/tasks` | member | List the active tasks with their options, when each was last logged, who logged the task last, and how often it was done today (`timesToday`, a quantity of 3 counts as 3, in the household's time zone) |
| GET | `/tasks/archived` | admin | List the archived tasks |
| POST | `/tasks` | admin | Add a task. `requestId` (optional) is a random text for this new task: sent again, it gives back the first one |
| PATCH | `/tasks/:id` | admin | Change a task. Only the fields that are sent change |
| PATCH | `/tasks/:id/archive` | admin | Archive a task |
| PATCH | `/tasks/:id/reactivate` | admin | Bring an archived task back |
| DELETE | `/tasks/:id` | owner | Delete an archived task for good |
| POST | `/tasks/:id/options` | admin, or member if the task allows it | Add an option to a task. A member sends no points: it gets the task's points |
| PATCH | `/tasks/:id/options/:optionId` | admin | Change an option |
| DELETE | `/tasks/:id/options/:optionId` | admin | Delete an option, or archive it if it was logged |
| POST | `/tasks/:taskId/complete` | member | Log a chore. `selectedOptionId` is needed on a task with options, unless members may add options to it. `requestId` works as on a new task. `sameDay` in the answer is another log of the chore on that day (who and when), or `null` |
| GET | `/tasks/:taskId/completions` | member | The logs of one task, 30 at a time, newest first. `next` in the answer is the `after` for the next page (`?after=...`), or `null` on the last one |
| GET | `/completions?days=7` | member | List the logs of the group. With `days`, only those typed in during the last that many days |
| GET | `/completions/page` | member | The logs of the group, paged like those of one task. `userId=2` gives one person's logs |
| GET | `/stats?period=week` | member | How often each chore was done, most first (a log with a quantity of 3 counts as 3), with `people`: how often each person did it (`id` and `times`), also one who left. `previous` has the total of the period before (`times`; as long, up to the same moment), or is `null` when the household has no log before the period. `period` is `week` (default), `last-week`, `month`, `year`, `all` (no period before), or `range` with `from` and `to` like the points |
| GET | `/stats/chores/:taskId?period=week` | member | One chore, archived ones too: how often each person did it and when last, the options with their counts, and who did it on each of the last 10 days. A member has their `color`, someone who left has `null` |
| DELETE | `/completions/:id` | member | Remove a log within 30 days after it was typed in (your own, or any as admin) |
| GET | `/health` | anyone | Check the API and the database |

## Structure

`backend/` holds the API, `frontend/` the React app, and `docs/` the README pictures.

### Backend

A request goes through these layers: `server.js` > `app.js` > `routes/` > `middleware/auth.js` > `controllers/` > `services/` > `models/` > MySQL.

| Folder or file | What it holds |
| --- | --- |
| `app.js` | The Express app. The tests load it without opening a port. |
| `server.js` | Connects to the database and starts the app. |
| `config/` | Reads `.env` and sets up the database connection. |
| `routes/` | The endpoints, with the auth and admin checks. |
| `middleware/` | The token, role and id checks, the rate limits, and the error handler. |
| `controllers/` | Read the request and send the response. |
| `services/` | The rules for households, completions and points, and adding a chore list. |
| `data/` | The ready-made chore lists. |
| `scripts/` | `loadChores.js`: loads a chore list into a household. |
| `models/` | The Sequelize models and how they link. |
| `utils/` | The token maker, the whole-number check for ids and amounts, the check for option names, the role check, the colors of the people, and `AppError`, an error with an HTTP status. |
| `tests/` | One Jest and Supertest file per feature, and the test database setup. |
| `requests/` | Requests to try by hand in VS Code. |

### Frontend

| Folder or file | What it holds |
| --- | --- |
| `src/App.jsx` | The routes. |
| `src/api.js` | Every call to the API: adds the token, reads the answer, turns failures into one error type. |
| `src/theme.js` | Light or dark: the system setting, also when it changes, or the choice made with the toggle. |
| `src/useFetch.js`, `src/useInvite.js`, `src/useSave.js`, `src/usePageTitle.js` | Hooks: load data from the API (again when the app comes back to the front), the household behind an invite code, one save with its error, and set the page title. |
| `src/postOnce.js`, `src/secondTap.js` | No double logs: the random id of a new log or chore, and the rule that stops the second tap of a double tap. |
| `src/messages.js`, `src/keptPlace.js`, `src/phoneMemory.js` | The message at the top of every page, what a page looked like before you left it, and what a phone remembers for each person (the order of "Your usual", the last period of each page). |
| `src/auth/` | Who is logged in (`AuthProvider`, `useAuth`) and the route guards. |
| `src/pages/` | One file per page. |
| `src/tasks/` | The parts of the tasks page. |
| `src/stats/` | The parts of How often and of the page of one chore. |
| `src/logbook/` | The list of logs by day, with Undo and Remove, and its paging. |
| `src/people/` | The color and letters of a person, the bar with each person's share, and the buttons that pick a person on Stats and How often. |
| `src/period/` | The choice of a period: a heading with a list on How often, the page of a chore and the points note, and buttons on Household. |
| `src/points/` | The points note on the tasks page (this week, this month or all time). |
| `src/household/` | The parts of the Household page, and leaving (in the account settings). |
| `src/profile/` | The parts of the profile page and the account settings, and the streak worked out from your logs. |
| `src/admin/` | Edit mode on the Chores page: the edit list, the sheet with the chore forms, categories, archived chores, and the form checks. |
| `src/components/` | Parts that more than one page uses. |
| `src/test/setup.js` | Test setup. The tests sit next to the files they test. |
| `e2e/` | The main flows in Chrome (`npm run test:flows`), and the browser steps they share with the speed check. |
| `scripts/` | `measure-speed.js`: the speed check on a slow phone (`npm run speed`). `make-icons.js`: makes the favicons and app icons from the logo (`node scripts/make-icons.js`). |
| `public/` | The favicons and app icons, made from the logo, and `manifest.webmanifest`: the name, colors and icons for "Add to Home Screen". |

## License

© 2026 Alp Işık. All rights reserved. No license, on purpose: you can read the code and learn from it, but not reuse it.
