# The frontend, page by page

What each page and each shared part does, and the small rules behind it. The map of the folders: [structure.md](structure.md). Why it is so: [decisions.md](decisions.md) and the decisions in the [plan](../PLAN.md). Paths are inside `frontend/`.

## The pages

- **`/`, tab 1, Chores** (`ChoresPage`): the points note (the period picked in its heading), then one tools row (`ListTools`): "Show" at the left, and at the right the magnifying glass (everyone) and, for admins and the owner, the pencil, "Edit list".
  - The glass opens the search field in the place of "Show", with the focus in it, and becomes the cross that closes and clears it.
  - The pencil turns on edit mode (`ChoreEditor`) and shows the toolbox in place of the cat. In edit mode that button is a crossed-out pencil, "Stop editing", and the tools row stays at the top of the screen.
  - Under the last chore stands "Add a chore" for admins (`AddChore`), with the category that "Show" picked. The new row comes into view and takes the focus (`newTaskId`, `ChoreRow`). Not in a search, and not under "Not done in a while".
  - There is no admin page: `/admin` opens edit mode (`OpenEditMode` in `App.jsx`, through location state). The sheet picks the chore from the loaded list by id: there is no API route for one task.
- **`/points`, tab 2** (`PointsPage`): the competition. The podium, then everyone's points in the period of the heading with their streak (`GET /group/points?period=month`, or a range of days: `period=range&from=2026-12-01&to=2026-12-07`, and `GET /group/streaks`), then your own streak with the last 7 days and your prizes, then the winners of the past months (`GET /group/winners`: 3, and "Show more").
  - A tap on a person opens their sheet (`PersonPointsSheet`): the same streak and prizes, and their top 3 chores of the picked period (`GET /group/members/:id/top-chores`).
  - Someone who is alone gets `InviteCard` and no podium, and past winners only when somebody else won once.
  - While the streaks load, the cards show no day and no prize yet, in their full size. The API counts the days: the app has no streak rule of its own.
- **`/stats`, tab 3, Stats** (`StatsPage`): everyone's logs day by day, or one person's (`?person=2`). By the heading are the link "How often", which takes the person along, and the pencil of edit mode, only for a person who can remove one of the logs, also one that comes with "Show more". Both stay in edit mode. When the logs of a person do not load, the row of people stays.
- **`/stats/how-often`** (`HowOftenPage`): the row of people, the period as a heading, and how often each chore was done (`ChoreCounts.jsx`, the words in `words.js`). `GET /stats` has the counts of each person, so a pick of a person loads nothing. For everyone, each bar is split in the colors of the people, and one line compares the total with the period before. A row opens the page of the chore with the same period (`chorePage.js`). The arrow goes back to Stats with the person picked here.
- **`/chores/:id` and `/stats/chores/:id`** (`ChoreStatsPage`): one chore, under the tab it was opened from (`chorePage.js`, the tabs in `BottomNav`): from Chores the first, from How often the third. Who did it last and the last 10 days (`ChoreLastDone`), the share of each person and the options in the period (`ChoreShares`: a kind of dinner is one line, and a tap shows its dishes), and its logs. The arrow goes back to the page before: How often with its period and person, or Chores (`state.back`, the words in `backLabel.js`).
- **`/people`, tab 4, People** (`PeoplePage`): you on top (`YouCard`: your name, role and color), then everyone else at home with their role. A row with something to do is a button. The round plus over them invites someone, and it is a big button in words for someone who is alone (admins; a member reads who to ask). The gear opens the settings. The household's name on Chores opens it too.
- **`/people/settings`** (`SettingsPage`, the People tab stays open): two groups. "You": your name, email and password, log out and log out everywhere (`LogOutButtons`), delete the account (`DeleteAccountSection`). "The household": its name and time zone (`HouseholdForms`: admins change them, a member reads them) and leaving (`LeaveSection`). The arrow goes back to People.
- **Old addresses:** `/household` and `/profile` go to `/people`, `/profile/settings` to `/people/settings`.
- **`/login` and `/register`**: with a code in the address they show `You are invited to <name>` in place of the chore chart, and a visitor with a code starts at `/register`. So does a visitor on a phone where nobody logged in before (`hadLogin` in `src/browser/phoneMemory.js`, `RequireLogin`).
- **`/start`** (`StartPage`, its parts in `src/start/`): one form is open, with a button for the other: starting a household, or joining when a code came with the link. It fills the field and waits for Join. After a start, the page stays to share the code.

## The log sheet (`src/logsheet/`)

- One sheet for every log with more to say than one tap: from the check of a chore with a list or a needed note, from "⋯" on every other.
- Its first screen has at most 8 tiles, then "More", or for few names the ideas and "Your own" (`ideas.js`: by the words of the chore, or by the key of a kind). On a dinner a tile opens its kind in the same sheet: one height, and nothing under the title moves, also at 200% text.
- The points show once: under the title, or on the blue button (`sheetWords.js`).
- "What was it?" is not there on a chore with no list and no ideas, like Vacuum: only in edit mode, so an admin can still give it a list. That is why the pencil is in every sheet of an admin.
- `nameOrder.js` has the order: a tile keeps its place, and passes another one only with 3 logs more, like "Your usual". `NameButtons.jsx` has the tiles and chips, `OwnName.jsx` the field of "Your own", and `NameSheet.jsx` the small sheet of the pencil for one name. The pencil saves one name at a time, so the log sheet stays open and draws its own `Toast`. A name that an admin adds to a fixed list opens that small sheet, because it needs its own points.
- A new name in "Your own" is logged only by the button at the field: the one at the bottom goes away, because it would lose the name.
- `LoggedToday` is the first line of the sheet when you logged the chore today: "You logged it at 18:16", with Undo (`myLogToday` in `GET /tasks`). It stands on every screen of the sheet, so nothing moves. The undo is the one of the row (`ChoreRow`), and closes the sheet.
- The amount, note and day fields are `LogDetails` (after another day is picked, the names come back into view), with the values and checks in `logInput.js`.

## The rows of Chores (`src/chores/`)

- `ChoreRow`: the name is a link to the page of the chore. Every row has the round check at its end (`LogButton`: it fills at the tap, shows the points, and stays filled as long as Undo is there), and before it "⋯" or, for 8 seconds after a log, Undo (`UndoButton`). With large text both go under the name.
- On the line of the points: who did it last, when, and how often, if that was today. The line has a fixed height. What does not fit goes out of view, first the word "today", then the points, and a long name is cut. `useToday` draws the list again after midnight.
- `ViewPicker` is the fold "Show": all chores, "Not done in a while", or one category (`choreViews.js`).
- `useUsualChores` gives "Your usual", in the order that this phone remembers (`usualChores.js` has the rules). Until a person has 3 usual chores of their own, the ones that the household does most fill the free places, and the heading says "Usual at home".
- `NoChores.jsx` has the texts for a list with no chores, or none that match.
- `search.js` looks in names, options and categories. `chorePoints.js` has the points preview and the labels ("Just counted" for 0 points).

## Edit mode (`src/admin/`)

- `ChoreEditor` has the edit rows, the chips, `CategoryTools`, `CategoryPicture` (the chooser: the whole library in a sheet, loaded when it opens) and `ArchivedChores`. A new category stands in the order of the names, so its heading takes the focus and comes into view.
- `ChoreSheet` holds the add and edit forms (`NewChoreForm`, `EditChoreForm`, `ChoreFields`, the checks in `choreInput.js`). A new chore with "dinner" in its name (`isDinner`) has the tick box "Ask what the dinner was", on by default, for the kinds. The names on a list change in the log sheet.
- `AddChore` is the button at the end of the list outside edit mode, and the one under a search with no match.
- `EditMode.jsx` in `src/components/` has the pencil and the row that stays at the top, for Chores, Stats, the page of a chore and the log sheet.

## Periods (`src/period/`)

- `PERIODS` in `period.js` is the one list, the same words on every page: All time, This year, This month, This week, Today, Pick dates. The note on Chores has the same list without the dates.
- `usePeriod` holds the pick: the range checks, the one picked at the start (the last pick on this phone on Points and How often, else `start`), and `closeRange`, back to the period picked before the dates. The pick is in the address (`?period=month`), so a reload and the way back keep it.
- `PeriodHeading` shows it on Points, How often and the page of a chore: the period as a heading, with the native list over its words (`PeriodSelect`, also the heading of the points note), and with the dates a cross at the end of its line. Under it, one muted line says the days, with the year when it is not this one, and the count (`periodText`: nothing for all time, where Points keeps the room of the line). `RangeFields` holds the two date fields, and says what is wrong when the person leaves them.

## People (`src/people/`)

- `markOf` gives a person their letters and color. `PersonMark` is the square with them, `PersonDot` a dot in the color before a name on the note on Chores, and `ShareBar` the bar with each person's part. A letter or a name is always with the color.
- `PersonPicker` (Everyone, You, the others: their marks with the names under them) and `usePerson` are the choice of a person on Stats and How often, kept in the address (`?person=2`).
- The color comes from the people of the household (`/group`, the points or the page of a chore): a log has only the name. Someone who is not in the household is grey.
- The 8 colors are in `markOf.js`, with the same keys as in the API, and their shades are `--color-person-*` in `index.css`.
- `ColorPicker` ("Your color", in `src/household/`, on People) shows a pick at once, saves one at a time, and waits half a second after an arrow key, because the arrows pick each color on the way.

## Points, people at home, settings, logs

- `src/points/`: the points bar on Chores (a `ShareBar`), the points list of the Points page (`PointsList`, with a `PointsRow` for each person: their mark, points, a bar in their color, their streak, and the place in words for a screen reader; the button is the name, and it covers the row), `StreakAndPrizes` (your card and the sheet of a person: `WeekStrip`, `Prizes`, the days of the prizes in `prizeDays.js`), `PastWinners`, the pinned paper note (`points-note.css`) that the bar and the list share, and `pointsPeriod.js`, the one remembered period of both.
- `src/household/`: the parts of People. `PeopleList` (the others with their role; a row opens `PersonSheet` with the actions) and `memberActions.js` (the words and the API call of each action, and who may take it).
- `src/settings/`: the parts of the settings. `NameForm` is one field with its own "Save" that shows after a change, for your name and the household's. After a save the focus goes to the heading of the group.
- `src/logbook/`: `LogBook`, the list by day that Stats and the page of a chore share. In edit mode it has Remove with a confirm for your own logs, and for an admin those of others, up to 30 days (`LogRow`, `canRemove.js`). `useLogPages` loads it page by page. `logMessages.js` has the words of the message after a log or an undo.

## What every page uses

- **`src/api/request.js`**: every API call. Adds the token, reads the JSON, turns every failure into an `ApiError` with a status (0 when the server can't be reached, or gave no full answer within 15 seconds: `TIME_LIMIT_MS`).
- **`src/api/useFetch.js`**: loads a page's data: `{ data, error, loading, changing, reload }`. Every reload is quiet: the old data stays on screen, also when the load fails, so an open sheet and its text stay. Only a 404 shows: what the page shows is gone. `changing`: another path (a new period) loads, and the old data still shows (`Reloading`). It reloads by itself when the app comes back to the front, not while a sheet is open and not within 5 seconds of the last load. `refreshOnReturn: false` turns that off, for a list that must not move ("Your usual", and logs opened with "Show more").
- **`src/api/postOnce.js`**: sends a new log or chore with its `requestId`. The same path and body within 10 minutes after a failed try is a retry. `changedFields.js`: what an edit form sends, only the fields that changed. `useSave.js`: one save of a part that shows its own error.
- **`src/messages/`**: `messages.js` holds the message at the top, for the whole app. `HouseholdLayout` draws it, so it is still there on the next page. `useMessages()` gives `showBriefly` (good news) and `showProblem` (stays until a tap on its cross). `useTellIfGone()` tells a failed save when the part that shows the error is gone. `useStatusText.js` holds a status line's text, and clears good news like "Copied" after a few seconds, a long text later.
- **`src/browser/`**: `keptPlace.js` keeps what a page looked like (scroll, search, open list), by the location key, so Back brings it back and a tap on a tab starts fresh. `phoneMemory.js` keeps what this phone remembers for each person, in `localStorage`. A browser that blocks site data remembers nothing, and the page still works. `secondTap.js` stops the second tap of a double tap (started in `main.jsx`). `theme.js` reads and switches light or dark, and follows the system setting while nobody used the toggle. `usePageTitle.js` sets the tab title and gives the ref for the page's `h1`, which takes the focus after a move to another page, but not when a button on the page only changes the part after the "?", or when a sheet closes.
- **`src/layout/`**: `HouseholdLayout` puts the tab bar (`BottomNav`) under every page in a household. `AppHeader` is 80 px high on every page, so the logo and the light/dark button never move; the page gives its picture as `art`. `PageHeading` is the heading with the arrow back. When `state.back` is where the arrow goes, it takes one step back in the history, so the page before keeps its place. The word under a tab is in px with a limit in vw, so it grows with a large text setting and never wraps on a 320 px phone.
- **`src/invite/`**: `joinLink.js` builds the invite link and keeps the code through login and registration. `useInvite.js` gets the household's name for a code. `InviteButton` (on People the round plus, or in words for someone alone, there and on Points) opens `InviteSheet`: the link, the code, and a new code. `InviteCode.jsx` shows the code with a round copy button, and `ShareInvite.jsx` has "Share invite" (the phone's share menu, where there is one) and "Copy the link": both also on `StartPage` after a new household.
- **`src/auth/`**: `AuthProvider` holds the user, `useAuth` reads it, `guards.jsx` has the route guards. `roles.js`: `isAdmin(user)`, and `mustHandOver(user, members)` (an owner with others hands over before a leave or a delete).
- **`src/components/Sheet.jsx`**: a native modal `<dialog>` from the bottom, which keeps the focus in it and gives it back to the button that opened it. With typed text, it asks before it closes. `sheetHistory.js` gives each open sheet, and each step in one, a step in the browser history: the phone's Back closes the small sheet, then goes from a kind to the kinds, then closes the sheet.
- **`src/components/icons.jsx`**: every icon of the app, also the tab icons and the sun and moon: drawn lines of one width (`LineIcon`), no text characters like × or ⋯.
- **`src/components/PageLink.jsx`**: a link to another page, its name and the arrow with no box.
- **`src/components/Reloading.jsx`**: the old numbers, pale, with "Loading…" over them while another period loads. **`ConfirmStep.jsx`**: "Are you sure?" before a change. It scrolls its buttons into view, over the tab bar.
- **`src/messages/LoadFailed.jsx`**: the reason and "Try again", which says "Loading…" during the new try and gives the focus to the heading when it works.
- **`src/time/time.js`**: every day and month in words goes through `dateInWords`: always English, on every phone. The time of a log (`makeTimeFormat`) follows the phone.
- **`src/index.css`**: the colors and fonts (`@theme`), and the shared classes (`.button-primary`, `.button-outline`, `.button-danger`, `.button-icon`, `.button-text`, `.button-row`, `.choice`, `.person-choice`, `.field-input`, the parts of a sheet, the names in the log sheet, and `.card`, the box of paper around the parts of a page of small facts).
- **`public/manifest.webmanifest`** sets the Home Screen name, launch path and standalone mode. `index.html` links the manifest, the favicons and the Apple icon.
- **`src/test/helpers.jsx`** has the test users, the fake API (`mockApi`, `sentBodies`, and `sentIds` for the `requestId`s), `renderApp`, `tapAt` (a tap with a place, for `secondTap.js`) and `findMessage` (waits for a text in an alert or status line).

## Login and tokens

- `localStorage` holds only the token, the theme choice (`chorelog.theme`), that somebody logged in on this phone (`chorelog.hadLogin`, it stays after a log out) and what `phoneMemory.js` keeps per person: the last order of "Your usual" (`chorelog.usual`, only chore ids), and the last period, never a range of days: one for the points, on Points and on the note on Chores (`chorelog.pointsPeriod`, at first this month), and one on How often (`chorelog.howOften`).
- The user always comes from `GET /auth/me`: at the start, after login, and after create, join and leave. Login and the household routes return a smaller user, or none.
- On a 403, load `/auth/me` again and let the guards redirect (removed, demoted, no household). Do not match on the error text. Also reload when the tab comes back into view.
- On a 401, end the login only if the saved token is still the one the request was sent with: a request from before a password change gets 401 with the old token. No token at all counts too: another tab logged out. `AuthProvider` ends a login only when someone was logged in, so a wrong password at login does nothing, and the login page says "You were logged out. Log in again." The same when the saved token goes away (the `storage` event).
- Five guards: logged in, logged out, logged in without a household, in a household, and admin (`RequireAdmin` sends others to `/`). `RequireNoHousehold` lets the owner who just started a household stay on `/start` to share its code (`state.newHousehold`).
