# Where things are

`backend/` is the REST API, `frontend/` the React app, `docs/` the docs and the README pictures. The `Dockerfile` puts the first two in one image. The head of each file says what it does. A test in the app sits next to the file it tests.

The app and the API have other words for the same thing:

| In the app | In the API and the database |
| --- | --- |
| household | group |
| chore | task |
| a name on the list of a chore, like "Push" | option |
| a log | completion |
| the points of a chore | `basePoints`, before the priority counts |

## Backend

A request goes `server.js` > `app.js` > `routes/` > `middleware/` > `controllers/` > `services/` > `models/`. `app.js` builds the app without opening a port, so the tests can load it. An address outside `/api` gets the built app from `frontend/dist`, when there is one (`middleware/builtApp.js`).

| Folder | What it holds |
| --- | --- |
| `config/` | Reads `.env`, connects to MySQL, runs the migrations (`migrate.js`), and says where the built app is. |
| `migrations/` | Every change of the tables, one file each, in the order of their names. |
| `routes/` | The endpoints, with who may use each one. |
| `middleware/` | The login and role checks, the id check, the rate limits, the check that a change comes from our own site (`ownSite.js`), the error handler, and the files of the built app. |
| `controllers/` | Read the request, call a service, send the answer. |
| `services/` | The rules and their queries, see below. |
| `models/` | The tables, how they link (`index.js`), and the column rules they share (`fields.js`). |
| `data/` | Fixed lists: the ready-made chores, the kinds of dinner with their words, the words of the chores that the app has ideas for, the 8 colors, the names of the category pictures, the invented household of a trial and of the README pictures. |
| `utils/` | Small helpers, such as the points formula (`logPoints.js`), what a name can be (`names.js`), the invite codes, the login cookie, the mails (`mail.js`) and `AppError`, an error with an HTTP status. |
| `scripts/` | Load a chore list into a household, empty a throwaway database, and the API for the README pictures. |
| `requests/` | Requests to try by hand in VS Code. |
| `tests/` | One file per feature, `helpers.js` to make users and chores, and a tiny build of the app (`builtApp/`). |

The services by topic:

- **The account:** `account.js`, and the link for a forgotten password (`passwordReset.js`).
- **The household:** `group.js`, its people and roles (`members.js`), their colors (`colors.js`), the locks (`groupLocks.js`), and reading its row, which can be gone (`findGroup.js`).
- **A trial:** opening one and deleting the old ones (`trial.js`), with the people and logs of `data/exampleHousehold.js`.
- **Chores:** `task.js`, the names on their lists (`taskOption.js`), the kinds of dinner (`dinnerKinds.js`), the most a household can have (`choreLimits.js`), a ready-made list (`choreList.js`).
- **Logs:** saving and removing one (`completion.js`), the lists of them (`completionList.js`), the last log of each chore (`lastLogs.js`).
- **Numbers:** points (`points.js`), streaks (`streaks.js`), past winners (`winners.js`), how often (`stats.js`). MySQL adds up the amounts (`countTimes.js`), so years of logs never leave the database. A year becomes a few thousand sums.
- **Days:** a period (`period.js`), and the day of a log in SQL (`householdDays.js`). MySQL knows no time zones by name without its extra tables, so Luxon finds the clock changes and the query gets them as minutes to add.

## Frontend

| Page | File in `src/pages/` | Its parts |
| --- | --- | --- |
| `/` Chores (tab 1) | `ChoresPage` | `chores/`, `categories/`, the log sheet in `logsheet/`, edit mode in `admin/`, the note in `points/` |
| `/points` (tab 2) | `PointsPage` | `points/`, the podium and the prizes in `art/` |
| `/stats` (tab 3) | `StatsPage` | `logbook/` |
| `/stats/how-often` | `HowOftenPage` | `stats/` |
| `/chores/:id`, `/stats/chores/:id` | `ChoreStatsPage` | `stats/`, `logbook/`, your log of today in `logsheet/` |
| `/people` (tab 4) | `PeoplePage` | `household/`, `invite/` |
| `/people/settings` | `SettingsPage` | `settings/` |
| `/start` | `StartPage` | `start/`, `invite/`, the account delete in `settings/` |
| `/login`, `/register` | `LoginPage`, `RegisterPage` | `auth/`, the trial button in `trial/` |
| `/forgot-password`, `/new-password#<token>` | `ForgotPasswordPage`, `NewPasswordPage` | `auth/` |
| `/privacy` | `PrivacyPage` | what the owner of the site fills in: `privacy/` |

`/admin` opens Chores in edit mode. `/household` and `/profile` are old addresses that go to People.

What every page uses, in `src/`:

| Folder | What it holds |
| --- | --- |
| `layout/` | The header, the tab bar, the heading with the arrow back, the light/dark button. |
| `components/` | A sheet, a form and its fields, a row of choices that swipes, a pick from the phone's own list, a confirm step, the pencil of edit mode, every icon. |
| `messages/` | What the app says: the message at the top, an error line, a status line, "did not load". |
| `api/` | The calls to the API: every request (`request.js`), loading a page (`useFetch.js`), one save (`useSave.js`), a new chore that is never there twice (`postOnce.js`). |
| `browser/` | The page title and focus, light or dark, what the phone remembers, the place in a list after Back, a tap on the open tab, the second tap. |
| `auth/` | Who is logged in, the route guards, the roles, the checks for an email and a password. |
| `trial/` | "Try it without an account", and the note over every page of a trial. |
| `people/` | A person's color and letters, the bar with each person's share, the line with each person's number, the buttons that pick a person. |
| `period/` | The choice of a period. |
| `time/` | Days and times in the household's time zone, also in words. |
| `art/`, `assets/` | Drawings in code, and the painted pictures ([look.md](look.md)). |
| `test/` | Test setup, the fake API and the test users. |

`index.css` has the colors, the fonts and the shared classes. Next to `src/`: `e2e/` has the main flows in Chrome, `scripts/` the speed check, the check for gaps in the privacy page, and the scripts that make the pictures and icons, `public/` the app icons and the manifest for the Home Screen.

## Login

- The login is a token in an httpOnly cookie, for `/api` only (`utils/loginCookie.js`). The browser sends it, and no script can read it. So the app keeps a mark in `localStorage` that there is a login, another one for each login (`src/api/request.js`). The one of a trial starts with `trial-`, so its end has its own words.
- The app never keeps the user. It always comes from `GET /auth/me`, because login and the household routes return a smaller user, or none.
- The token holds the user id and `tokenVersion`. The role and the household are read from the database on each request. A password change, a link for a forgotten password and "Log out everywhere" raise `tokenVersion`, so every older token gets 401.
- **On a 403**, the app loads `/auth/me` again and the guards redirect: the person was removed, or has another role. The app compares it with the household and the role from before, and says what is gone (`src/auth/lostAccess.js`).
- **On a 401**, the login ends only if the mark is still the one from when the request was sent. A request from before a password change comes back with a 401 too, and the new login is good.
- When another tab logs out, this one does too, and the login page says why.

## What the phone remembers

In `localStorage`, by name: that there is a login, the theme, that somebody logged in here once, and for each person the order of "Your usual", the period of the points, the one on How often, the last household and role, and the logs that are on their way or got no answer yet (`src/browser/phoneMemory.js`). A browser that blocks only this remembers nothing, and every page still works. One that blocks cookies too can't log in, and the login page says so.
