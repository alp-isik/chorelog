# Where things are

`backend/` holds the API, `frontend/` the React app, and `docs/` the long docs and the README pictures.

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

| Folder or file | What it holds |
| --- | --- |
| `src/App.jsx` | The routes. |
| `src/api.js` | Every call to the API: adds the token, reads the answer, turns failures into one error type. |
| `src/theme.js` | Light or dark: the system setting, also when it changes, or the choice made with the toggle. |
| `src/useFetch.js`, `src/useInvite.js`, `src/useSave.js`, `src/usePageTitle.js` | Hooks: load data from the API (again when the app comes back to the front), the household behind an invite code, one save with its error, and set the page title. |
| `src/postOnce.js`, `src/secondTap.js` | No double logs: the random id of a new log or chore, and the rule that stops the second tap of a double tap. |
| `src/messages.js`, `src/keptPlace.js`, `src/phoneMemory.js` | The message at the top of every page, what a page looked like before you left it, and what a phone remembers for each person (the order of "Your usual", the last period of each page). |
| `src/joinLink.js`, `src/changedFields.js`, `src/useStatusText.js` | The invite link, what an edit form sends (only the fields that changed), and a status line that clears by itself. |
| `src/auth/` | Who is logged in (`AuthProvider`, `useAuth`) and the route guards. |
| `src/pages/` | One file per page. |
| `src/tasks/` | The parts of the tasks page. |
| `src/stats/` | The parts of How often and of the page of one chore. |
| `src/logbook/` | The list of logs by day, with Remove in edit mode, and its paging. |
| `src/people/` | The color and letters of a person, the bar with each person's share, and the buttons that pick a person on Stats and How often. |
| `src/period/` | The choice of a period: a heading with a list on Points, How often and the page of a chore, and the list of the points note. |
| `src/points/` | The points note on the tasks page, the points list on the Points page, and the period they share. |
| `src/household/` | The parts of the Household page: the name and the time zone, the people with their roles and the actions on them, the invite code, and leaving. |
| `src/profile/` | The parts of the profile page (your color, the last 7 days, the prizes) and the account settings, and the streak worked out from your logs. |
| `src/admin/` | Edit mode on the Chores page: the edit list, the sheet with the chore forms, categories and the chooser for their picture, archived chores, and the form checks. |
| `src/assets/` | The painted pictures, in folders by what they are: `categories/` (the library of category pictures, named after the category), `cats/`, `logo/` and `pages/` (one per page). `sizes.json` has the size of each. |
| `src/art/` | The part that shows a painted picture, and the small drawings in code: the podium, the cottage, the rosettes of the prizes and the paw prints. |
| `src/components/` | Parts that more than one page uses. |
| `src/test/setup.js` | Test setup. The tests sit next to the files they test. |
| `e2e/` | The main flows in Chrome (`npm run test:flows`), and the browser steps they share with the speed check and the README pictures. |
| `scripts/` | `measure-speed.js`: the speed check on a slow phone (`npm run speed`). `make-icons.js`: makes the favicons and app icons from the logo (`node scripts/make-icons.js`). `cut-art.js`: cuts the painted pictures out of their green background. `readme-pictures.js`: takes the README pictures of the household in `readme-household.js` (`npm run readme:pictures`). |
| `public/` | The favicons and app icons, made from the logo, and `manifest.webmanifest`: the name, colors and icons for "Add to Home Screen". |
