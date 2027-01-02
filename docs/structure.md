# Where things are

ChoreLog has two halves. `frontend/` is the React app that runs in the browser. `backend/` is the API that checks the rules and talks to MySQL. They speak JSON over `/api`.

Read the first two parts once. Use the rest to find a file. Most files start with a comment that says what they do. A test stands next to the file it tests, and the ones of the API are in `tests/`.

The words are the same in both halves and in the database: household, chore, log, note, category. A name on the list of a chore, like "Push", is an `option` in the code. The points of a chore are `basePoints`, before its priority counts, and `roomPoints` are its points for one room.

## One tap on Log

Somebody taps the round check of "Dishes". This is the way, file by file. The same way with all of the code: [understand.md](understand.md).

**In the app** (`frontend/src/`)

1. `chores/ChoreRow.jsx` draws the row, and `chores/useChoreRow.js` knows what a tap does.
2. `chores/useRowLog.js` ignores a tap that comes too soon, and starts the log.
3. `chores/sendLog.js` gives the log an id, and `chores/waitingLogs.js` keeps it on the phone. The check fills.
4. `api/request.js` sends `POST /api/chores/3/logs`.

**In the API** (`backend/`)

5. `app.js` lets the request through the doors that are for everyone, such as the rate limit, and picks the router.
6. `routes/chore.js` has the address. First `middleware/auth.js` reads who you are and your household.
7. `controllers/log.js` takes what it needs from the request and calls the service.
8. `services/log.js` has the rules: was this log sent before, and is the chore still there? `services/logInput.js` checks the note, the amount, the day and the rooms.
9. `models/Log.js` is the table. MySQL saves the row, and the answer goes back with a 201.

**Back in the app**

10. `pages/ChoresPage.jsx` sees that the log is saved, and loads the chores and the points again. `services/scoreboard.js` works the points out, as they are never stored.

Everything else goes the same way: a part of a page > `api/` > a route > a controller > a service > a model. To load data, a page uses `api/useFetch.js`. To save a form, it uses `api/useSave.js`.

## The API: `backend/`

`server.js` starts it: it connects to MySQL, updates the tables and opens the port. `app.js` builds the app without a port, so the tests can load it.

An address outside `/api` gets the built app from `frontend/dist`, when there is one. Under `npm run dev` the API runs alone, and the app comes from Vite.

### The way of a request

- `routes/`: one file for each thing. Every address is here, with who may use it.
- `middleware/`: what runs before or after a controller.
  - `auth.js`: who is logged in, and the checks `requireHousehold`, `requireAdmin` and `requireOwner`.
  - `checkId.js`: is the id in the address a number?
  - `ownSite.js`: refuses a change that another site sends.
  - `rateLimits.js`, `securityHeaders.js`: how often somebody may ask, and the headers of each answer.
  - `underPath.js`, `builtApp.js`: for an app under a path such as `/chorelog`, and the files of the built app.
  - `errorHandler.js`: turns every error into JSON with a clear text.
- `controllers/`: read the request, call a service, answer. No rules here.
- `services/`: the rules and their queries, see below.
- `models/`: one file for each table. `index.js` says how they link, and `fields.js` has the column rules they share. The rooms of a log are rows of their own (`LogRoom.js`).

### `services/`: the rules

**Accounts and households**

- `account.js`: make one, log in, change it, delete it. `passwordReset.js`: the link for a forgotten password.
- `household.js`: start, show, change and join a household. `members.js`: leave, remove somebody, roles.
- `householdLocks.js`: the locks that a change of a household takes first. `findHousehold.js`: reads its row, which can be gone.
- `colors.js`: the color of each person.
- `trial.js`, `fillTrial.js`: "Try the app", and the invented people and logs in it.

**Chores**

- `readChores.js`: read them. `chore.js`: add, change, archive and delete them. `choreInput.js`: checks what an admin sends.
- `choreOption.js`: the names on the list of a chore. `dinnerKinds.js`: the kinds of a dinner, such as Pasta.
- `category.js`: the categories. `choreList.js`: adds the ready-made chores to a household. `choreLimits.js`: the most that one can have.
- `sharedNames.js`: which chores have the same name, so the app says the room too.

**Rooms**

- `rooms.js`: read them, and say in which ones a chore is done. `saveRooms.js`: saves the whole set at once. `placeChores.js`: gives the chores a room after that.

**Logs**

- `log.js`: make one. `changeLog.js`: correct, move or remove one. `logInput.js`: checks what a person sends.
- `logList.js`: the logs page by page, and the short list of the last days.
- `lastLogs.js`, `lastByRoom.js`: who did each chore last, in the whole home and in each room.

**Numbers**

- `points.js`: what one log is worth. `scoreboard.js`: who is ahead. `streaks.js`, `winners.js`: days in a row, and who won each month.
- `stats.js`, `choreStats.js`, `roomStats.js`: how often, for all chores, one chore and one room. `statsParts.js`: what these three share.
- `chart.js`: the chart on History.
- `countTimes.js`, `lastTimePer.js`: MySQL adds up the logs and finds the last ones.

**Days**

- `period.js`: from when to when "this week" is. `householdDays.js`: the day of a log in the time zone of the household, in SQL.
- `daysOff.js`: the days off that people mark. `countDaysOff.js`: how many of them count.

### The other folders

- `config/`: reads and checks `.env` (`env.js`), connects to MySQL (`database.js`), runs the migrations (`migrate.js`), and knows the address and the folder of the built app.
- `migrations/`: every change of the tables, in the order of their names ([how](setup.md#the-tables)). An old file keeps the words that the tables had then.
- `data/`: fixed lists, such as the ready-made chores (`choreLists.js`), the words that sort a dish (`dinnerKinds.js`), the kinds of room, the 8 colors, and the invented household of a trial.
- `utils/`: small helpers.
  - `logPoints.js`: the formula of the points. `limits.js`: how long a text can be. `names.js`: what a name can be.
  - `token.js`, `loginCookie.js`: the login. `mail.js`: sends a mail. `inviteCode.js`: makes a code.
  - `AppError.js`: an error with an HTTP status. The services throw it.
- `scripts/`: load a chore list, empty a test database, and the API for the README pictures.
- `requests/`: requests to try by hand in VS Code.
- `tests/`: one file for each feature. `helpers.js` makes users, chores and logs.

## The app: `frontend/src/`

`main.jsx` starts React. `App.jsx` has the address of every page, and who may open it. `layout/HouseholdLayout.jsx` stands around every page of a household: the menu, the message at the top, and the rooms of the home.

### The pages: `pages/`

| Address                                     | File in `pages/`                        | Its parts are in                                                                             |
| ------------------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------- |
| `/` (tab 1)                                 | `ChoresPage`                            | `chores/`, `categories/`, `logsheet/`, `dinner/`, and `editmode/` for admins                 |
| `/points` (tab 2, when points are on)       | `PointsPage`                            | `points/`, `art/`                                                                            |
| `/history` (tab 3)                          | `HistoryPage`                           | `stats/`, `logbook/`                                                                         |
| `/history/how-often`                        | `HowOftenPage`                          | `stats/`                                                                                     |
| `/history/rooms`, `/history/rooms/:id`      | `RoomsPage`, `RoomStatsPage`            | `stats/`                                                                                     |
| `/chores/:id`, `/history/chores/:id`        | `ChoreStatsPage`                        | `stats/`, `logbook/`, `logsheet/`                                                            |
| `/people` (tab 4)                           | `PeoplePage`                            | `household/`, `invite/`                                                                      |
| `/people/settings`                          | `SettingsPage`                          | `settings/`                                                                                  |
| `/people/settings/rooms`                    | `RoomSettingsPage`                      | `rooms/`. Only for the first rooms of a home: after that they change on Chores, in edit mode |
| `/start`                                    | `StartPage`                             | `start/`, `rooms/`, `invite/`, `settings/`                                                   |
| `/start?code=` in a household or a trial    | `InvitePage`                            | `invite/`, `household/`                                                                      |
| `/keep-trial`                               | `KeepTrialPage`                         | `trial/`, `auth/`, `rooms/`                                                                  |
| `/login`, `/register`                       | `LoginPage`, `RegisterPage`             | `auth/`, `trial/`                                                                            |
| `/forgot-password`, `/new-password#<token>` | `ForgotPasswordPage`, `NewPasswordPage` | `auth/`                                                                                      |
| `/privacy`                                  | `PrivacyPage`                           | `privacy/`: what the owner of the site fills in                                              |

`/admin` opens Chores in edit mode. Old addresses still work: `/household` and `/profile` go to People, and `/stats` to History.

### `chores/`: the list to log from

- **The list:** `ChoresToLog.jsx` picks what shows. `ChoreList.jsx` is the list, `HomeChores.jsx` the one of a home with rooms, `PlaceChores.jsx` the one of a picked room. `Cards.jsx` are the cards they stand in.
- **One row:** `ChoreRow.jsx`, or `SmallChoreRow.jsx` for a chore of the whole home under a room. `useChoreRow.js` has what both do, and `logsOfRow.js` says which row a log is for.
- **On the row:** `LogButton.jsx`, `UndoButton.jsx`, `RowMessages.jsx` ("Not logged"), and the line under the name: `TapPoints.jsx`, `DoneToday.jsx`, `LastHere.jsx`, `RoomsLeft.jsx`.
- **A log on its way:** `useRowLog.js`, `sendLog.js`, `waitingLogs.js`, and `notLogged.js` for what the screen says about it.
- **What shows:** `useChoreView.js` holds the pick, such as a room, and `choreViews.js` lists what there is to pick. It is a row on a phone (`PlacePicker.jsx`) and a list at the side of a wide window (`RoomsAtSide.jsx`).
- **The search:** `useChoreSearch.js`, `search.js`, and `sameWords.js` with the words that mean the same.
- **"Your usual":** `useUsualChores.js`, `usualChores.js`, `lastRooms.js`.
- **Over and beside the list:** `useOverList.js` loads the points, `PointsOverList.jsx` shows them, and `BoardNotes.jsx` are the notes at the right of a wide window.

### `logsheet/`: the sheet with the details of a log

- `LogSheet.jsx` is the sheet. `useSheetScreen.js` says which screen of it shows.
- `SheetNames.jsx`, `NameButtons.jsx`: the names to pick, such as the dishes. `nameOrder.js` sorts them, `ideas.js` offers new ones.
- `WhereCard.jsx`, `RoomTiles.jsx`: "Where" and "Which bathroom?". `useWhere.js` holds the pick.
- `LogDetails.jsx`: the day, the amount and the note. `logInput.js` checks them and makes the body of the request.

### `editmode/`: what an admin changes on Chores

- **The list:** `ChoreEditor.jsx` is all of edit mode. `EditList.jsx` is the list in it, `HomeEditor.jsx` the one of a home with rooms, and `EditRow.jsx` one row. `useListChanges.js` archives and brings back.
- **The form of a chore:** `NewChoreForm.jsx` and `EditChoreForm.jsx` share `ChoreFields.jsx` and `useChoreSave.js`. `choreInput.js` checks the values.
- **"Where is it done?":** `WhereField.jsx`, with the choices from `chorePlaces.js`.
- **Ideas for a new chore:** `newChoreIdeas.js`, shown by `NameIdeas.jsx`.
- **Rooms, floors and categories:** `RoomSheet.jsx`, `FloorSheet.jsx`, `EditCategoryForm.jsx`. `homeChange.js` makes the body of a change of the rooms.
- **Several chores at once:** `PickedChores.jsx` is the bar, `usePickedChores.js` the ticks, `pickedEdits.js` what is sent.

### The parts of the other pages

- `categories/`: the heading and the picture of a category or a room. `categoryLibrary.js` has all the pictures, `groupByCategory.js` puts chores under their category.
- `dinner/`: the note "Tonight's dinner" on a wide window.
- `points/`: the Points page, and its note on Chores. `pointsShown.js` says if the household shows points: every part that says points asks it. `pointsPeriod.js` is the one period for both places.
- `stats/`: the chart of History (`ChoreChart.jsx`, its shape in `chartShape.js`), the counts, and the page of a chore or a room.
- `logbook/`: the logs by day (`LogBook.jsx`, one in `LogRow.jsx`), and removing them. `useLogPages.js` loads them page by page, `canRemove.js` says who may take one back.
- `household/`: everyone on People, the colors, and "Time off". `useHousehold.js` loads the people.
- `invite/`: the code and the link to join. `start/`: the forms to start or join a household.
- `settings/`: one form for each setting, and "Delete account".
- `trial/`: "Try the app", the note on every page of a trial, and the form to keep it.
- `rooms/`: the rooms of the home, for every page.
  - `useHome.js`: the rooms and floors, loaded once. `RoomsForm.jsx`, `roomPlan.js`: the form that sets them up.
  - `places.js`: the places a chore can have. `roomsOfChore.js`: the rooms that a log is for. `roomViews.js`: the chores of a picked room.
  - `choreGroups.js`: the heading that a chore stands under. `placeText.js`: the words for it.

### What every page uses

- `api/`: everything that talks to the API.
  - `request.js`: every request. `useFetch.js`: loads data. `useSave.js`: one save. `useActionError.js`: its error.
  - `lastAnswers.js`: the last answers, so a page shows something at once. `postOnce.js`: a new chore that is never there twice.
  - `changedFields.js`: only what an edit changed. `limits.js`: how long a text can be.
- `auth/`: the login. `AuthProvider.jsx` holds who is logged in, `useAuth.js` gives it to a part, `guards.jsx` protects the pages, `roles.js` says who is an admin. `accountChecks.js` checks an email and a password.
- `layout/`: the frame of a page. `AppHeader.jsx`, `BottomNav.jsx` (the tab bar, or the menu at the side), `PageHeading.jsx`, `Side.jsx` (a part under the menu), `BoardPage.jsx` (a page with no menu). `cardSides.js` puts the cards in two columns.
- `components/`: parts with no topic, such as `Sheet.jsx`, `Form.jsx`, `FormField.jsx`, `ConfirmStep.jsx`, `SwipeRow.jsx`, `LoadingOrFailed.jsx`, and every icon in `icons.jsx`.
- `messages/`: what the app says: the message at the top (`Toast.jsx`, `messages.js`), an error line, "did not load", "nothing yet".
- `browser/`: what the browser does.
  - `backSteps.js`: what Back closes. `keptPlace.js`: the place in a list after Back. `useOpenTabTap.js`: a tap on the tab that is open.
  - `phoneMemory.js`: what the phone remembers. `theme.js`: light or dark. `useIsWide.js`: is it the page of a computer?
  - `secondTap.js`: stops the second tap of a double tap. `usePageTitle.js`: the title and the focus of a new page.
- `people/`: the color and the letters of a person, the bar with everyone's share, the buttons that pick a person.
- `period/`, `time/`: the choice of a period, and days and times in the time zone of the household, also in words.
- `art/`, `assets/`: drawings in code, and the painted pictures ([look.md](look.md)).
- `test/`: the test users, the fake API and `renderApp`.

**The styles:** `index.css` loads them, in an order that counts. `styles/` has what every page uses: the colors and sizes, the frame of a page, the buttons, the cards, the fields. `layout/page-columns.css` makes the two columns of a wide window. What only one part has stands in a CSS file next to it, such as `chores/board.css`.

**Two parts of React that come back in many files:** `flushSync` draws the page at once, so the next line can move the focus to something new on it. `useEffectEvent` lets an effect read the newest values, and not run again when they change.

## Next to them

- `frontend/e2e/`: the tests in Chrome. `main-flows.js` is what a person does, and `phone.js` and `computer.js` both run it. `any-window.js` has what is the same everywhere, `window-sizes.js` the layout at each size, `app-steps.js` the steps they share.
- `frontend/scripts/`: the speed check (`measure-speed.js`), the check for gaps in the privacy page, the code in [understand.md](understand.md) (`fill-understand.js`), and the pictures and icons (`cut-art.js`, `pictureList.js`, `make-icons.js`, `readme-pictures.js`).
- `frontend/public/`: the app icons, and the manifest for the Home Screen.
- `docs/`: these pages and the README pictures. `Dockerfile`: puts both halves in one image.

## Login

- **The login is a token in a cookie that no script can read**, for the `/api` of this app only (`utils/loginCookie.js`). So the app keeps a mark in `localStorage` that there is a login, a new one each time (`auth/loginMark.js`). The mark of a trial starts with `trial-`, so its end has its own words.
- **The token says only who you are**, with a `tokenVersion`. The role and the household come from the database on each request. A new password and "Log out everywhere" raise the version, so every older token gets a 401.
- **A login lasts 60 days and is renewed by use** (`utils/token.js`). When the token is over a day old, `verifyToken` puts a new one in the answer, and that answer is never cached. The one of a trial ends with the trial.
- **"Log out" is for this phone.** It takes the cookie away and leaves another one, `chorelog_logged_out`, with the id of the login (`loginId`). A renewed cookie that comes too late then gets a 401.
- **The app does not store the user.** It always comes from `GET /api/auth/me`, because other answers have a smaller user, or none.

What the app does when the API says no:

- **401:** the login ends, but only if the mark is still the one from when the request was sent. A late answer from before a new password must not end the new login. The other tabs log out too, and the login page says why.
- **403:** the person was removed or has another role. The app loads the user again, the guards send them to the right page, and `auth/useAccessChange.js` says what changed.
- **429** (too many requests): nobody is logged out. The page keeps its data, or says it with "Try again".

A new role also shows without a 403. A page that stays open for half a second loads the user again, at most every 5 seconds (`layout/HouseholdLayout.jsx`). A page that loads the people does it too when your role there is another (`household/useHousehold.js`). When two loads run at once, the one that started last counts.

## What the phone remembers

In `localStorage`, all in `browser/phoneMemory.js` but the login mark and the theme:

- that there is a login, that somebody logged in here once, and light or dark
- for each person: the order of "Your usual", the period on Points and on How often ("last week" and "last month" only while the app is open), the last household and role
- for each person: the logs that are on their way or got no answer yet

A browser that blocks this remembers nothing, and every page still works. One that blocks cookies too can't log in, and the login page says so.
