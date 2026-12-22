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
| `services/` | The rules and their queries, one file per job: the account (`account.js`), the household with its people, colors and locks (`group.js`, `members.js`, `colors.js`, `groupLocks.js`), chores and the names on their lists (`task.js`, `taskOption.js`, `dinnerKinds.js`), logging (`completion.js`, `completionList.js`, `lastLogs.js`), and the numbers (`points.js`, `stats.js`, `period.js`). |
| `data/` | The fixed lists: the ready-made chore lists, the kinds of dinner, the colors of the people, and the names of the category pictures. |
| `scripts/` | `loadChores.js`: loads a chore list into a household. `emptyDatabase.js`: makes and empties the database of the tests or of the README pictures. `readmeApi.js`: the API for the README pictures. |
| `models/` | The Sequelize models and how they link. |
| `utils/` | The token maker, the whole-number check for ids and amounts, the check for option names, the role check, the invite codes, and `AppError`, an error with an HTTP status. |
| `tests/` | One Jest and Supertest file per feature, and the test database setup. |
| `requests/` | Requests to try by hand in VS Code. |

## Frontend

Paths in this part are inside `frontend/`. A test sits next to the file it tests.

| Folder or file | What it holds |
| --- | --- |
| `src/main.jsx`, `src/App.jsx` | The start of the app, and the routes. |
| `src/index.css` | The colors, the fonts, and the classes that many parts share, like the buttons. |
| `src/pages/` | One file per page. |
| **The parts of one page or one feature** | |
| `src/auth/` | Who is logged in (`AuthProvider`, `useAuth`), the route guards, the roles, and the frame of the login and register pages. |
| `src/start/` | The page for someone with no household: start one, or join with a code. |
| `src/invite/` | The invite code and its link: showing, sharing and reading them. |
| `src/chores/` | The Chores page: the list, a row with its Log and Undo buttons, "Show", the search, "Your usual", and what a chore is worth. |
| `src/logsheet/` | The sheet behind "Log" and "⋯": the names to pick, the amount, the note and the day, and the pencil for one name. |
| `src/admin/` | Edit mode on the Chores page: the edit list, the sheet with the chore forms, categories and the chooser for their picture, archived chores, and the form checks. |
| `src/categories/` | A category: its heading, its picture (`categoryLibrary.js` has all of them), and the chores in groups. |
| `src/points/` | The points note on the Chores page, the points list on the Points page, and the period they share. |
| `src/household/` | The Household page: the name and the time zone, the people with their roles and the actions on them, the invite code, and leaving. |
| `src/stats/` | How often each chore was done, and the page of one chore. |
| `src/logbook/` | The list of logs by day, with Remove in edit mode, its paging, and the words of a log. |
| `src/profile/` | The profile page (your color, the last 7 days, the prizes, the streak) and the account settings. |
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
| `src/art/` | The part that shows a painted picture, and the small drawings in code: the podium, the cottage, the rosettes of the prizes and the paw prints. |
| **Tests and tools** | |
| `src/test/` | Test setup and helpers. |
| `e2e/` | The main flows in Chrome (`npm run test:flows`), and the browser steps they share with the speed check and the README pictures. |
| `scripts/` | `measure-speed.js`: the speed check on a slow phone (`npm run speed`). `make-icons.js`: makes the favicons and app icons from the logo (`node scripts/make-icons.js`). `cut-art.js`: cuts the painted pictures out of their green background. `readme-pictures.js`: takes the README pictures of the household in `readme-household.js` (`npm run readme:pictures`). |
| `public/` | The favicons and app icons, made from the logo, and `manifest.webmanifest`: the name, colors and icons for "Add to Home Screen". |
