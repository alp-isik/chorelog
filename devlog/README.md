# Devlog

One short entry per work session, newest first, with a picture when the look changed. Open work is in [PLAN.md](../PLAN.md). The entries before 2026-12-08 come from the git history.

## 2026-12-22, a review of all the code

- Fixed: an admin who changed a chore while a log of their own was on its way got "Something went wrong.", and the change was not saved. The two waited for each other in the database.
- Fixed: a day with a year typed as 26, not 2026, made the buttons in the log sheet do nothing. Now the sheet says that the time must be from the year 2000.
- Fixed: a phone that still showed a chore that was just archived could add a name to it. Now it says that the chore is not on the list any more.
- Fixed: the points typed for a new chore with a fixed list were saved as 0. They count when everyone may add to the list later.
- Simpler: saving a log is split into finding the chore, checking the note and writing the log. The old and the new code gave the same answer for 3584 inputs.
- A test compares the points formula and the limit of 10 of the app with the API. Both stand in `backend/utils/logPoints.js` for the API.
- `householdDays.js` shows an example of the query it makes.

## 2026-12-22, fewer taps in the first days

- "Add a chore" stands at the end of the list, for admins. The new chore comes into view, ready to log.
- The log sheet takes back your own log of today: "You logged it at 18:16", with Undo. The note on Chores says what the three dots are for.
- "We have a pet" at the start gives a category Pets with Feed and Walk.
- A phone where nobody logged in before opens on "Make an account".
- "Usual at home" is on top until you have 3 usual chores of your own: yours first, then what the household does most.
- "What was it?" is gone where there is nothing to pick, like on Vacuum. An admin still finds it with the pencil.
- A new chore with "dinner" in its name has a tick box for the kinds, so "Clean up after dinner" can say no.
- A chore that got one name by mistake logs with one tap again when that name is removed. A phone that still shows the name gets a clear answer, not a log of something else.
- Also fixed: the form to add a chore opens at once, and the first page no longer scrolls sideways with 200% text.
- One new home from zero on a phone, before and after: the account 5 taps and 1 swipe, now 4 and 0. Two chores for a dog 12, now 1. A wrong log an hour later 4, now 2. "Clean up after dinner" added and logged 8, now 6, but with 5 swipes in place of 2 to the end of the list. Three logs on the second evening 3 taps and 4 swipes, now 3 and 0.
- Tested in Chrome from 320 to 1280 px, light and dark, and with 200% text. The flow test has 2 new steps.

![The start with a pet and the log sheet with Undo by day, Usual at home and a chore with nothing to pick by night](images/2026-12-22-fewer-taps.webp)

## 2026-12-22, calmer buttons and clean pictures

- A chore is logged with a round check. It is open, fills at the tap, and the points rise from it. The three dots beside it are quiet, and the arrow in the row is gone.
- "Manage" is gone: the whole row of a person opens what you may do. A plus over the list invites someone. Someone who is alone still reads "Invite someone".
- "How often" on Stats and the ways to other pages are words with an arrow, with no box. The people to pick are their marks with the names under them.
- The settings and the sheet of a person are lists of rows, in place of a wall of buttons. "Show more" and "Add a chore" have no box any more.
- Every round button is 44 px, every icon has a line of 2 px, and its weight is in the middle. The lists in the forms have the app's own arrow.
- With 200% text the names of the chores have a line of their own, so they no longer break after each letter.
- The pictures: the fridge on People is whole, with its lower door and its feet. The cottage in the settings is painted like the rest, by day and at night. The bucket, the cup, the duck and the towels have the same line and shadow as the other categories. Every picture is sharp on a phone with 3 pixels per dot, and the app icon has no pale box in its tile.
- A blind test on four screens, with no word about the app before: the check, the plus, the rows of the people and the gear were found. "Yesterday" behind the three dots was only a guess.
- Tested in Chrome at 320, 390 and 1280 px, light and dark, with 200% text and with the keyboard.

![Chores and Stats by day, People and the settings by night](images/2026-12-22-calm-buttons.webp)

## 2026-12-22, a review of the new code

- Fixed in the API: an edit of a chore that waits checks the role again, so someone who was just removed changes nothing. Names on the list of a new chore follow its points. A removed name comes back with the points an admin gives it. A date like 2026-13-01 gets a clear answer, not an error 500. The server log no longer holds the values of a failed query, like an email.
- Fixed in the app: Stats went blank after the last log on the page was removed. A slow save that worked could say that it failed. A new name on a fixed list was worth 0 points without a word: now its small sheet opens. Edit mode in the log sheet can always be stopped.
- Gone: the one-time sort of old dishes.
- The README has a picture of the log sheet.

![Logging a dinner: the kinds by day, the dishes under Pasta by night](../docs/dinner.webp)

## 2026-12-22, the first day in a new home

- Three people tried the app with only a task card, on a phone screen and an empty database: somebody who starts a home for two and a dog and logs a week, the partner who gets the link, and somebody tired who logs three things at 23:00. All three got there: in 52, 17 and 3 taps.
- Where they stopped, and what is fixed: a new category landed out of view, so it looked like nothing happened. The blue button at the bottom logged a dinner without the name that was just typed. The fields for another day pushed "Legs" out of view. "Join Our flat" looked like a button.
- What needs a choice, such as "Add a chore" at the end of the list, is in the plan.
- Fixed on Points and Stats: the buttons of "Remove?" open over the tab bar. One person whose logs do not load no longer takes the person buttons away. A tie for 3rd shows everyone. "Try again" says that it loads. Each trash can says which log it removes. A date gives no error while you type it.
- Days and months are in English on every phone, "1 pts" is "1 pt", and the open tab shows in high contrast.
- Tested in Chrome at 320, 390 and 1280 px, light and dark, with 200% text and with the keyboard. The flow test has 3 new steps.

![A new category in view, another day with the names under it, a typed dinner with one button, and the invite](images/2026-12-22-first-day.webp)

## 2026-12-22, People, and Points as a competition

- Tab 4 is People: you on top with your color, everyone at home with their role, and one big "Invite someone" button with the link and the code. "Manage" is a word now, not "⋯".
- One settings page behind the gear, in two groups: "You" and "The household". A name or a time zone saves on its own. The Household page and Profile are gone, and their old addresses go to the new places.
- Points has the streak of everyone, your prizes with the last 7 days, and the winner of each past month. A tap on a person opens their prizes and their top 3 chores.
- Someone who is alone gets an invitation in place of a podium of one.
- The API counts the streaks, the winners and the top chores. On 2 years of logs of 4 busy people (27,687 logs): the streaks took 700 ms and 16 MB on the phone, and now take 115 ms and 1 KB. The points of all time went from 600 to 30 ms.
- Every button is at least 44 px high, and a round one takes a tap 4 px around it. Nothing jumps while Points, People and the settings load.
- Gone, because nothing used them: `/stats/logs`, `/admin/chores/new`, `/admin/chores/:id`, and the last log of each name on a list in `GET /tasks`.
- Tried in Chrome as an owner on day one, a member of a home of 4, and somebody who invites the partner: 3 taps from Chores to the phone's share menu.

![People and Points by day, the sheet of a person and the settings by night](images/2026-12-22-people-points.webp)

## 2026-12-22, the code in order

- Fixed: five changes of a chore's category at the same moment froze the whole API for 50 seconds. A new name could come back into an account that was deleted at that moment. An email with other accents logged in too, with 10 tries of its own.
- The API works the same way everywhere: a controller reads and answers, a service has the rules. The household service is split into the household, its people, their colors and the locks.
- The app's files are in folders by what they do: `chores/`, `logsheet/`, `categories/`, `start/`, `invite/`, `layout/`, `messages/`, `api/`, `browser/`, `time/`. The Chores page, the log sheet and the start page are split into parts, and every form saves with the same hook.
- `CLAUDE.md` went from about 8,300 to 2,100 words. The rest is in `docs/`: the decisions, the pages and the look.
- The same before and after: 288 pictures of 72 screens (phone and desktop, day and night) and 316 answers of the API.
- The flow test expects the new points of dinner again, so the checks on GitHub can pass.

## 2026-12-22, dinner in two taps

- "Log" on "Make dinner" shows kinds (Pasta, Tacos and wraps, Soup and noodles, ...), at most 8, also with 40 dishes. A tap opens the dishes of that kind in the same sheet, and "Just pasta" logs without a dish.
- A new dish goes under the kind where you add it. Its words place it from the first screen, in English and Norwegian. No clear word: Other.
- One log sheet for every chore. The gym, breakfast and lunch have ideas, and "Your own" gives any chore a list.
- The pencil in the sheet opens one name: rename it, move it, give it its own points or remove it. The long list left "Edit chore". A name follows the points of the chore until it has its own.
- The page of a chore adds the dishes up per kind, and a tap shows them.
- Old dishes are sorted once with `npm run sort-dishes`. Tested on data that the old version made: every log and every total is the same, also after a second run.
- Every sheet has the same, smaller title. With 200% text nothing under it moves, and it no longer breaks after each letter.

![The kinds and Pasta by day, the pencil and the page of the chore by night](images/2026-12-22-dinner-kinds.webp)

## 2026-12-22, one look on every page

- The header has the same height everywhere, so the logo, the name and the light/dark button stay in their spot from page to page. The logo has no light box around it at night.
- The tabs have words under their icons: Chores, Points, Stats, Profile.
- Stats and the logs of a chore are calm: no trash can and no Undo on the rows. The pencil of Chores is there too, and in edit mode the logs that you may remove show their trash can. No row moves when it opens.
- Roles are one quiet word, the arrow of a chore row stands in one spot, and the account settings are cards with buttons of one width.
- Measured in Chrome on 8 pages at 390 and 320 px, on a desktop and with 200% text, light and dark.

![Stats before and in edit mode by day, Chores and the account settings by night](images/2026-12-22-one-look.webp)

## 2026-12-22, a Points tab, a Household page and a fuller Profile

- Tab 2 is Points: the podium and everyone's points in a period, and nothing else.
- The household has its own page, behind its name on Chores: the name and the time zone, the people with their roles, the invite code and "Leave household". The actions on a person open in a sheet.
- An admin picks the picture of a category from the whole library, for a new one or an old one. With no pick, the app picks by the name, and "By the name" goes back to that. The API keeps the pick (`picture` on a category) and takes only names from the library.
- Profile has three cards: your color, your streak with your longest one, and prizes for 5, 10, 20, 50, 100 and 365 days in a row with a bar to the next. A prize stays when the streak breaks. The color left the account settings.
- With 200% text on a 320 px phone, the names on Points, Household and Profile stand on a line of their own, so they no longer break after each letter.
- Tried in Chrome at 390 and 320 px and on a desktop, light and dark, and with 200% text: a new person alone, 3 people, and 6 with long names, with taps and with the keyboard.

![Points and the picture chooser by day, the Household page and Profile by night](images/2026-12-22-points-household.webp)

## 2026-12-21, a picture for every kind of chore

- A library of 52 painted pictures for the chore categories a home can have: dishes, car, dog, garden, gym, bills and many more. A category gets the first picture with a word in its name ("Dog walks" the dog). A name with no match shows no picture, never a filler.

## 2026-12-21, one look for the same kind of thing

- The period is a heading with the phone's own list on every page, also on Household: the row of period buttons and the calendar icon are gone. The same 6 choices everywhere, and the points take "This year" too.
- The note on Chores and the Household page share one period, so they never show two numbers. A new phone starts on this month.
- A cross at the end of the period line closes the dates and goes back to the period before. One line under the heading says the days and the count.
- Chores has one tools row: "Show", a magnifying glass that opens and closes the search, and the pencil. The search field no longer takes a row of its own.
- A chore's page opened from Chores stays under the Chores tab, and its counts say "15×" like every other count.

![Chores with the tools row by day, and Household with the period heading by night](images/2026-12-21-app-map.webp)

## 2026-12-21, points for today

- "Last week" is "Today" on Household and How often, and the points note on Chores can show today too. Today starts at midnight in the household's time zone.
- How often compares today with the same part of yesterday, by the clock, also on a day when the clocks change.
- Every period list goes from big to small, as the buttons do: the note on Chores now starts with all time.

![Household with Today picked by day, and the points note on Chores with "Points today" by night](images/2026-12-21-today.webp)

## 2026-12-19, small fixes and tidier code

- How often compares a range of days with the same number of whole days before it, also when the clocks change in between.
- A list that only admins change can't end up empty any more when two admins change it at the same moment.
- Household: a person who is gone already leaves the list at once, and after a lost answer the list shows what is true now.
- An old error goes away on "Cancel", and when Stats shows another person.
- The old Manage address opens edit mode once, not again after each reload.
- The pictures lie in folders by what they are, and the longest files are split. The app looks the same.

## 2026-12-19, a README that shows the app

- The README is short: what ChoreLog is, how it looks and how to run it. The features, the API, the folders and the long setup have their own pages in `docs/`.
- `npm run readme:pictures` takes the README pictures from the running app, by day and by night: Chores, Household, How often and the page of a chore. It uses its own database, with 3 invented people and 5 weeks of logs. The time in the pictures is always the same, so a picture changes only when the app does.

## 2026-12-19, the period list in dark mode

- The list that opens from "Points this month" is easy to read in dark mode. It had the dark text of the note on a dark list.

## 2026-12-18, your own color

- "Your color" in the account settings: 8 dots. A tap saves it, and the points, the bars, the logs and the person buttons have it at once.
- Each color is for one person. A taken one shows the mark of its owner, as in the logs. When two people pick one at the same moment, one gets it, and the other reads "Nora has that color."
- Who comes into a household gets the first free color, or keeps their own when it is free there. From 9 people on, the colors come round again. White is gone.
- New API route: `PATCH /group/my-color`. The answers that list the people have their `color`. Accounts from before get a color at the next start of the API, in the order of the accounts: the first 3 people keep blue, green and yellow, the 4th was white and is orange now.
- Household and Profile show it too: the podium, the points list with its bars, and the note with your letter. The gold, silver and bronze of the places are gone: gold looked like the person with yellow. The height of the step is the place.
- With the keyboard, the arrows save only the color they stop on.
- Tried in Chrome at 390 x 844 and 320 x 568, light and dark, and with 200% text, with 1 to 9 people: double taps, a slow and a lost answer, two phones at the same moment, a removal while the page is open. The colors were also checked as color-blind people see them.

![The 8 colors in the account settings by day, and the bars on How often in them by night](images/2026-12-18-your-color.webp)

## 2026-12-18, How often by person

- How often has a button for each person, as on Stats. A pick shows only what that person did, and it stays on the way from Stats and back. Each button has a dot in the person's color.
- For everyone, each bar is split in the colors of the people who did the chore. "11×" in place of "11 times". Someone who left is grey.
- The period is a heading with a list to pick from: "All time", "This month", "Pick dates". The page of a chore has the same one.
- The change per chore is gone. One line compares the total with the period before. A chore that was not done in the period is not in the list.
- `GET /stats` gives `people` for each chore, and the total of the period before as `previous.times`. `previousTimes` per chore is gone, and so are the chores with 0.
- A painted calendar stands next to "Your usual" on Chores.
- A long name breaks inside its button on a 320 px phone, and the two date fields stand one under the other when large text leaves no room. On the page of a chore, the numbers of a person go on a line of their own then.
- Tried in Chrome at 390 x 844 and 320 x 568, light and dark, and with 200% text: 1, 3 and 5 people, an empty household, a person with no chores, Back, Forward, a reload and the keyboard.

![How often for everyone, with bars in the colors of the people, and for one person](images/2026-12-18-how-often.webp)

## 2026-12-18, Stats opens on the logs

- Stats shows what everyone did, day by day, with a button for each person. The old address `/stats/logs` still works.
- "How often" by the heading opens the counts per chore on their own page. The "Done lately" notes are gone: the logs say the same.
- You pick the period of the points note on Chores too: tap "Points this month". The note, Household and How often each open on your last pick on this phone. How often and the page of a chore start on All, not on this week.
- One style of drawn icons in the whole app. Undo and Remove in the logs, Remove in a list, "⋯", − and + are round icon buttons, with the word as a tooltip.
- A request with no answer stops after 15 seconds and says so. A second try of each save is safe: joining or starting a household opens it when only the first answer was lost.
- A wide invite code (WMWMWMWM) fits on one line from 320 px.
- With very large text (200%) on a small phone, "Edit list" goes under the search field, so Chores no longer scrolls sideways.
- CI: a stuck job stops after 10 minutes. The test with 50 failed logins has 30 seconds: 54 password checks one after the other took 2.4 s of its 2.6 s here, and more than 5 s on a slow CI machine.
- Tried in Chrome at 390 x 844 and 320 x 568, light and dark: Back, Forward, a reload, the old address, an empty household and an API that never answers.

![Stats by day and by night: the logs of everyone, with a button for each person](images/2026-12-18-stats.webp)

## 2026-12-18, pictures that stay and the long view

- The picture of a category stands right after its name, and stays there in edit mode, with the edit buttons at the right. Each picture is level with its name now (the cat bowl stood too low).
- Household opens on the points of all time. The note on Chores shows the points of this month.
- Profile has only your name, your streak and the link to your logs. The points and "Your usual" showed there a second time.
- Tried in Chrome at 390 x 844, 320 x 568 and 1280 x 800, light and dark: the pictures do not move when edit mode starts.

## 2026-12-18, nothing twice, nothing lost

- A double tap on a button that goes away (a sheet, Archive, "Bring back", Undo) no longer hits what comes under the finger. A quick tap anywhere else counts at once.
- A second try after a lost answer logs once (`requestId`, a unique index on logs and tasks). An edit sends only what changed, so two admins do not undo each other.
- An error shows where the tap was. A save that fails after you left the page tells it on the next one. A log or a chore that is gone already says so, and goes off the screen.
- A sheet with typed text asks before it closes. The phone's Back closes a sheet and stays on the page. A failed load or a slow save no longer takes away an open form.
- Logged out in another tab, or the login ended: the login page, with the reason.
- After a log: "Maya did it too, at 18:20." or "You did it yesterday too."
- Chores: the name of a chore opens its page, and Back comes to the same place in the list. "Not done in a while" is for everyone. "Your usual" has 6 chores that keep their places. The search is empty again after a log.
- Stats and Household: "Last week", and a loading sign with no jump. Stats keeps its place and its open list after Back.
- Small: "last 30 days" at the counts on Profile, dark mode follows the phone while the app is open, "1,5" points is refused and not read as 15, the invite code fits on one line at 320 px, and the period buttons fit at 200% text.
- Tried in Chrome as two people at 390 x 844 and 320 x 568, light and dark: double taps 0.04 to 0.4 s apart, lost and slow answers, and Back, Forward, a reload and a save with a sheet open.

## 2026-12-18, logs you can trust

- A quick tap in a log sheet counts at once. Only the second tap of a double tap is ignored: one on about the same spot in the first half second.
- The log button says the day when it is not today: "Log it for yesterday, +4 pts". On a chore with a list, the day is right over the names and stays in view.
- A chore that was done today shows the time and the count: "You, 18:16 2× today". The API counts it (`timesToday` in `GET /tasks`) with as many queries as before.
- A page that stays open past midnight no longer shows the logs of yesterday as today.
- A log can be removed for 30 days after it was typed in, by its maker or an admin. Undo stays one tap for 24 hours. After that, Remove asks first, with the chore and the day.
- Tried in Chrome at 390 x 844 and 320 x 568, light and dark: double taps at 3 heights of the screen, "Yesterday" after 0.2 s, two people on one chore, logs of 5 and 31 days ago.

## 2026-12-18, easier for a new person

- "Make dinner" can be logged without naming the dish: "Log it, +4 pts". A name in the field adds the dish and logs it in one step.
- When: Today, Yesterday or Pick a day, with no time to fill in. The message names the day ("Logged Clean the shower for yesterday, +2 pts").
- A chore that was done today says who did it last ("Kim, today").
- A search finds categories too. With no match, an admin gets "Add "litter"", and a member reads who can add it.
- /start opens with "Start a new household", or with "Join" for someone with an invite link. Both choices fit on a phone.
- An invite link opens on "Make an account" and says whose household it is ("Join Kim and Robin"), from the new API route `GET /group/invite/:code`. The page after a new household has "Share invite".
- Points are explained in one line on /start and in the add form. That form starts with the name, the list to pick from comes last, and the total shows by the priority.
- An open page loads its data again when the app comes back to the front.
- Every save closes its form and says so at the top. Edit mode has "Done", always in view. The name and the email stay on the sign-up page after a step back.
- No comparison with the period before while the household has no older logs. A deleted chore's page has "Back to Stats" in place of "Try again".
- Tried in Chrome with two phones at 390 x 844, 375 x 667 and 320 x 568, light and dark, from the plain link and from an invite link.

## 2026-12-18, a page per chore, and all logs

- A tap on a chore on Stats opens its page: who did it last and who never did, the last 10 days as squares, each person's share, the options picked most, and every log.
- "All logs" shows what everyone did, day by day, or one person's logs. "Last 7 days" on Stats and "Your logs" on Profile are gone, and links to this page took their place. The rows of "How often" are shorter.
- Two new API routes, `GET /stats/chores/:taskId` and `GET /completions/page`. The logs of one chore are paged now too, 30 at a time.
- A person has the same color everywhere. The green of the light mode is a little darker, so white letters on it are easy to read.
- The picked period is in the address, on Stats and on Household, so back and a reload keep it. Days and times of logs follow the household's time zone.
- After an undo the focus goes to the next log, and a double tap on Undo takes back one log, not two.
- Tried in Chrome at 390 x 844, 320 x 568 and 1280 wide, light and dark, with 2 and 6 people, 45 options, and 0, 1 and 200 logs.

## 2026-12-18, Stats: newest first, and amounts count

- The tabs are now Chores, Household, Stats, Profile.
- "Last done" is "Done lately": the chore logged last comes first. "Show all" is on the right, beside the heading.
- A log with an amount of 3 counts as 3 in all the numbers of "How often" (MySQL adds up the amounts), and the total says "23 chores done" in place of "23 logs".
- The profile counts the same way: "Chores done" in place of "Logs", and the times in "Your usual". The order of "Your usual" follows, on Chores too. A chore still needs 2 logs in 30 days to be there.
- Tried in Chrome at 390 x 844 and 320 x 568, light and dark, with long names and counts of 3 digits.

## 2026-12-18, Undo in the row, and the "⋯" form in a sheet

- After a log, Undo takes the place of "⋯" in that row for 8 seconds, with the countdown ring around it. Each row has its own, so two quick logs both stay and each can be undone. The row does not move or change size.
- The message at the top is only text, and after an undo it says "Undo: Dishes". It goes away after 3 seconds, and taps go through it. Before, its Undo covered the Log button of another chore.
- A failed undo shows its error in the row, above the tab bar, and gives 8 new seconds to try again.
- "⋯" and a chore that needs a note open their form in the bottom sheet, in place of under the row, where the tab bar could cover it.
- Tried in Chrome at 390 x 844, 375 x 667 and 320 x 568, light and dark, with a fake API.

## 2026-12-18, the Stats tab

- A new tab, Stats, between Chores and Household, with a line chart icon and a painted clipboard on top.
- "Last done": a sticky note per chore, the one done longest ago first, with the option of its last log ("Make dinner: Tacos, yesterday"). 4 notes first, then "Show all".
- "How often": All, Year, Month, Week and the calendar for a range of days. Each chore with how often it was logged, a bar, who logged it, its options, and the change from the period before ("+2"), up to the same moment. A line on top gives the total ("23 logs, 4 more than the same part of last week").
- "Last 7 days" moved from Chores to the end of Stats, with Undo for your own logs and Remove for an admin, for 24 hours.
- `GET /api/stats` counts the logs in MySQL per chore, option and person, in the household's time zone. The period checks of the points and the stats are in one file.
- The period buttons are one shared part on Household and Stats, in one row also on a 320 px phone.
- Tried in Chrome at 390 x 844 and 320 x 568, light and dark, with two weeks of demo data and older logs.

## 2026-12-18, period buttons and the option order

- The Household points pick the period from big to small: "All", "Month", "Week", then a calendar button for a range of days ("Dates" for screen readers and as a tooltip). Week is still picked at the start.
- The log sheet shows the options in the order they were made (Breakfast, Lunch, Dinner), also after other logs. With more than 8, "Recent" on top shows the 3 logged last, and "All" below lists every option in that order.
- The log sheet says "Pick one to log." on every chore.

## 2026-12-18, meal chores start with no dishes

- "Make breakfast", "Make lunch" and "Make dinner" in both ready-made lists are chores with options where members add them, with no options at the start. "Log" opens a sheet with only "+ Add new": the first dish is added at the chore's points and logged. The row shows those points.
- A chore where members add options may have none: it can be made with none, and its last option can be removed. Members adding can be turned off only while it has an active option. Other chores with options still keep at least one.
- The add form lets the last option row go when members add options.
- Tried in Chrome at 390 x 844, light and dark, as a member: "Make dinner", add "Tacos", it logs, and the sheet shows it the next time.

## 2026-12-18, one Log button and the log sheet

- Every chore row has one "Log" button. The option buttons on the row and the "Which one?" picker are gone.
- "Log" on a chore with options opens a sheet with the chore's name: the options logged last first, and with more than 8, "Recent" (the last 3), a search with a "3 found" status line, and the rest. One tap on an option logs it, closes the sheet and shows the message with Undo. "How many, when, note" opens the amount, a note and an earlier time first. Taps in the sheet's first half second are ignored, so a double tap on "Log" logs nothing.
- "+ Add new" at the end of the sheet, the same words on every chore, adds an option at the chore's points and logs it.
- Meals are three chores in both ready-made lists: "Make breakfast", "Make lunch" and "Make dinner", with no options. The starter list has 18 chores, our own list 54.
- Tried in Chrome at 390 x 844 and 320 x 568, light and dark, as an admin and a member.

## 2026-12-18, one Chores page

- Admins set up the chores on Chores: "Edit list" turns each chore into a pencil and an archive box, and each category gets rename, delete and "+ Add a chore" with that category picked. The toolbox takes the cat's place while it is on. The Manage tab and its pages are gone; their old addresses open edit mode, with the sheet for a chore.
- The add and edit forms open in a sheet over the list (a native `<dialog>`). The focus stays in it, and goes back to the button that opened it.
- In edit mode, chips show all chores, the archived ones (bring back, and delete for good for the owner), the ones with no points, and the ones not done in a while, never logged first.
- A search over the list for everyone finds chores by their name or an option's name.
- A chore with 1 to 4 options shows them as buttons on its row: a tap logs that one, and the message says "Logged Gym: Push". A chore worth 0 points shows "Just counted", and its log has no points.
- The picker shows the options logged last first, and a search with more than 8. A chore can let members add an option ("+ New dish" for a meal): it gets the chore's points, because members can't set points.
- The API sends when each chore and option was last logged, and lets a member add an option to a chore that allows it.

## 2026-12-18, invite code

- The code has one round copy button with a two-pages icon. "Copied" shows in the status line for a few seconds.
- "Share invite" opens the phone's share menu with the join link and a line with the code. Where there is no share menu, it copies the link and says "Link copied". It sits in one row with "Make a new code".
- The QR code, "Copy the link" and the `qrcode` package are gone.
- New invite codes use only consonants without Y and the digits 2 and 5 to 9, so they can't spell a word. A short ban list catches rude strings without vowels, also with digits for letters (5HT). Older codes still join.

## 2026-12-18, Household and Profile layout

- Household starts with a house card: the cottage, the household name as the h1, the time zone in one line, and a pencil for admins that opens the name and time zone form. Then the points with the podium, and last the invite code. The tab title is "<name> - Household".
- The invite code has "Copy the code" and "Copy the link" side by side. The QR code and the link text open with "Show QR code".
- Profile shows the stats first. A gear by the name opens the account settings on `/profile/settings`, with an arrow back. The account tests moved with them.
- Round icon buttons share one style (`.button-icon`): the theme toggle, the pencil, the gear and the arrow back. The Household tab icon is a house.
- Household shows a painted fridge at the top in place of the puppy: a star chart, a child's house drawing, a star, a flower and a rainbow magnet. It has no night picture, so it gets the usual night light and shadow. The puppy pictures are gone.

## 2026-12-17, podium places

- The podium steps have place colors: 1st gold, 2nd silver, 3rd bronze. A tie shares the place and the color.
- In the points list, each person on the podium has a round badge before the name, with the letters and color of their step. A screen reader reads "1st place" there, and skips the "Top" tag next to it. The other names keep the same start.
- The puppy sits alone at the top, as big as the Chores cat. The podium moved beside the "Points" heading, its steps on the heading's baseline.

## 2026-12-17, logo

- The logo is the painted clipboard house. It sits by the name in the header, as tall as the name's line, and it is the favicon and the app icons. The Home Screen icons have the board color behind it, so they have no clear corners.
- `scripts/make-icons.js` makes the favicons (16 and 32 px) and the app icons from the big logo cut, `src/assets/logo-large.webp`. The SVG favicon is gone.
- The paw prints show only by a pet category (cat, dog or pet in the name). Other categories with no painted picture show nothing, and the headings still line up.

## 2026-12-17, painted extras

- Each chore category of the ready-made lists (Cleaning, Kitchen, Bathroom, Laundry, Trash, Cats, Errands, Outdoors) has a painted picture next to the paw prints. Other categories keep the paw prints only. The heading keeps one height while the pictures load.
- Register shows a more detailed key ring: the tag is a little cottage with a door, a window and roof tiles, with a heart and a paw charm.
- Household: the podium has one step for each person with points (1, 2 or 3), each with an initial, and no empty steps. The cat on the podium is gone. A golden retriever puppy sits next to it by day and sleeps at night. The drawing keeps one size for 0 to 3 steps.
- `scripts/cut-art.js` cuts several pictures from one painted sheet, and they keep their sizes next to each other.
- Three painted logo options are ready to pick from. None is in the app yet.

## 2026-12-17, painted pictures

- Painted watercolor pictures replace the drawings in code on Login (the cat at the door), Register (the keys), Start (the cat in the moving boxes), Profile (the trophy shelf), Manage (the toolbox) and the chore forms (the clipboard). On Chores the cat stretches by day and sleeps at night, and the painted cat sleeps on the Household podium.
- Each picture keeps its room while it loads, with a soft block in its place, so the page does not jump. The block also stays if the picture fails. At night the pictures get a little less light and a soft shadow.
- `scripts/cut-art.js` cuts the green screen out of a painted original and saves a small WebP (6 to 22 KB each).
- The page drawings and the cats in code are gone. The podium, the cottage, the paw prints and the category drawings stay.

## 2026-12-17, drawings on every page

- Household: a podium at the top shows the top 3 of the picked period, with an initial on each step and the cat asleep on the top step. A tie shares a place, and only people with points stand on it. The points list sits on a pinned paper note. A cottage stands by the household name.
- Each page has its own drawing, one that fits what the page is for: on Login the cat waits at the door, on Register a new key with a name tag, on Start the cat peeks out of the moving boxes, on Profile a shelf with your mug and a trophy, on Manage a toolbox, on the chore forms a clipboard. The stretching cat stays on Chores.
- Every page has the fine paper grain of Chores, on a warmer light board. The wrinkled paper and its seams are gone.
- The page drawings are redrawn in the Chores style, and every cat shares one new round head: small ears, closed happy eyes, pink cheeks, thin whiskers. Lines on the board have their own night color, so the whiskers and the porch lamp show at night.

## 2026-12-17, Chores

- The ginger cat stretches by day and sleeps at night. Each chore category has a small SVG drawing.
- The weekly points link looks like a pinned note. The tab bar takes less space and keeps 48 px tap targets.

## 2026-12-16, Home Screen and invites

- Added a manifest and icons so ChoreLog can open from the Home Screen without browser bars.
- Admins can share a link or a QR code. The code follows the visitor through login and registration. Joining still takes a tap.
- Added Chrome checks for a replaced invite and the member view. Read the QR images back in both themes.

## 2026-12-16

- Remove on a chore's option asks first, with the same confirm step as the other deletes, and its button is red like them.
- "Delete category" and "Delete for good" are red, like the other deletes.
- After an archive, Manage says "Archived Dishes. You can bring it back below."
- The backend has lint (oxlint) and format (Prettier) with the frontend's settings, and CI runs both before the backend tests. Prettier restyled the backend once.
- Dependabot: npm `overrides` lift glob, minimatch and uuid to patched versions under Jest, nodemon and Sequelize. `npm audit` finds 0 vulnerabilities.
- `CLAUDE.md` matches the code again: the date range for the points, the 2-minute phone clock rule, and the five route guards.
- A deleted account shows as "Deleted member" on old logs, and its points stay. The delete also replaces the stored name, and the email gets a random part, so nobody can take the address first. A member who only left keeps their name.
- Login takes the same time for an unknown email as for a wrong password (about 46 ms each), so it no longer tells which emails have an account.
- "Log out everywhere" on the Profile page ends the login on every phone.
- The REST Client files make a made-up account in their SETUP, so they hold no real login. CI runs with a read-only token.

## 2026-12-11

- New on the Household page: a 4th choice, Dates, next to Week, Month and All time. It shows the last 7 days first; two date fields pick any first and last day. `GET /group/points?period=range&from=&to=` counts whole days in the household's time zone.
  - From its review: the 7 days follow the household's calendar, and a day outside the years 2000 to 2999 is not sent (a year typed digit by digit sent 3 requests).
- Speed pass, part 1: `npm run speed` in `frontend/` measures the load and the slowest frames on a phone screen with a 4x slower processor. The scroll, the tabs and the logs stay at 60 fps or more. On Slow 4G the chores show after 3.6 s; each bigger win needs a choice (see `PLAN.md`).
- Review of the app. No serious security hole.
- Fixed from the review:
  - A refused value gets the app's own words, not Sequelize's ("Priority is required."), with one message per field.
  - Nobody can take the email a deleted account gets (`@deleted.invalid`): before, a member could block another person's account delete with it.
  - An account delete checks the password, and a chore delete checks that the chore is archived, inside their transaction, so a request at the same moment cannot slip in between.
  - A tap on a row with an open log panel closes the panel. Before, it logged 1 now and left the panel open.
  - The invite code stays on the screen after the owner switches to a chat app and back. Before, the page jumped to the chores.
  - A log on a chore that an admin just archived says "This chore is not on the list any more. Reload the page."
  - At 200% text or on a 320 px screen, no page scrolls sideways, and the last tab stays on screen.
  - Screen readers hear which option field is wrong, in the new chore form and the log panel.
  - From the code review of the run: a failed load on "Go to my household" keeps the code and says so; a removed option takes its error with it; an email change at the moment of an account delete changes nothing.
  - The plan's stale lines are gone, the priority labels come from the points formula, and 3 unused exports are gone. The README no longer gives a test count that goes stale.
- The main flows in Chrome: `npm run test:flows` in `frontend/` registers an owner, starts a household, joins it as a second person with the code, logs a chore, undoes a second log, and deletes both accounts. CI runs it in a new `flows` job, with the API on its own MySQL. A broken Undo makes it fail.
- The speed script works like the pull-the-lever copy: it skips frames from before a recording, and a slow first frame now counts. The tab changes to Household and Profile have 1 or 2 frames over 17 ms, and the first log 1 to 4.
- Tried and undone: option rows that wrap at 320 px (the × button sat alone on a second row).
- Log times: a phone in a 12-hour language shows "Today 5:34 AM" (was "05:34 AM"), and a Norwegian one still "Today 05:34". The first try took the zero away from both; the fix asks `Intl` if the language uses 12 hours (the same check as in Cellverse).
- "Earlier" at the current minute works when the phone's clock is a little fast: a time up to 2 minutes ahead counts as now.
- A screen reader reads the delete account warning with the password field.
- The priority labels and the log amounts use the times sign: "High ×3", not "High x3".
- Package updates from Dependabot: dotenv 18 (tested with the real `.env`: 219 tests, the server starts), and actions/checkout and actions/setup-node v7 in CI.
- The README shows the app first: a short "Why" and an "In the app" part with a picture of the Household page, then "How the API works".

## 2026-12-10

- Fixed a flaky frontend test that turned CI red on a plan-only commit: the tab bar test read the page title and focus the moment the heading showed, but the page sets them in an effect just after. On a slow runner it saw the title of the test before. The test now waits for them. Proved with a 30 ms delay on the effects: the old test failed with the CI error, the new one passed.
- The CI workflow ran on GitHub for the first time and passed (backend tests on MySQL, frontend lint, tests and build). The README has its badge now.
- Docker Compose ran for the first time: both containers start and report healthy, `/api/health` answers, and a register (in the container's own database) returns 201. The README no longer says it has not run.
- A deleted account frees its email: the email becomes `deleted-<id>@deleted.invalid`, so it is no longer stored, and the same person can register again. Before, the email stayed taken (409). The account row stays archived, so the logs keep their points. 1 new test, failed on the old code.
- The README shows the chores page on a phone, in light and dark mode (`docs/screenshot.webp`, taken with Playwright from the Demo Household).
- Dark mode, a first touch-up: the wrinkled board texture is calmer (it looked like storm clouds), and the paper color (cards, inputs, the tab bar) is a step lighter than the board, so they stand off it like white paper on the light board. Every text pair still passes WCAG AA (ink on paper 10.8:1, muted 6.2:1). Compared in phone shots of every page, before and after. Tried and dropped: a warm "night-light" glow at the top (amber on purple looks muddy).
- "Delete account" on the Profile page: the current password, then the account closes. It leaves the household first, by the rules of Leave (an owner with others hands over first, the last one out closes it), in one transaction, so a wrong password changes nothing. The account is archived (`isActive` false), not deleted, so its logs keep their points. The app logs out. `DELETE /api/auth/me`, with its own limit on wrong tries. The password is checked before any lock. An owner who must hand over sees one note in Leave, for both. 5 new backend tests and 4 new frontend tests, each failed on the old code. Tried in Chrome on a test account in dark and light: a wrong password shows the error, the right one logs out, and the login then fails.
- Docker and CI: `backend/Dockerfile`, `.dockerignore` and `docker-compose.yml` run the API with its own MySQL 8.4 (no npm cache in the image), both with a health check. The database has no port on the PC, so the local MySQL keeps 3306. `.github/workflows/ci.yml` runs the backend tests against a MySQL service, and the frontend lint, tests and build. `DB_PRIVATE_NETWORK=true` lets mysql2 log in to the `db` service without TLS. 2 new tests (1 failed on the old code). Checked: `docker compose config`, the workflow parses, and the tests pass with the CI's `127.0.0.1`. Not run yet: the containers (no images on the PC) and the workflow on GitHub.
- CORS is off unless `.env` has `CORS_ORIGIN`, the frontend's address after a deploy. Before, every site could call the API from a browser. The dev server and a phone on the Wi-Fi need none: the Vite proxy makes the API the same address. 2 new tests, both failed on the old code. Checked in Chrome: the app loads and logs in through the proxy.
- Checked in Chrome: the "Earlier" time picker blocks a time in the future, and a past time logs with the right points. The longest names the API allows (household, category, chore, option, username, note) wrap on every page at 320px wide, in light and dark: no page scrolls sideways. Nothing needed a fix.
- Renamed the app to ChoreLog (it had the name of the older PHP app): the page titles, header, messages, packages, docs, the GitHub repo and the folder. The dev database moved to `chorelog_dev` with its data; the tests use `chorelog_test`. A saved login and theme move to the new `chorelog.*` keys, so nobody is logged out (checked in Chrome).
- "Your usual" on the chores page: your top 3 chores of the last 30 days, each logged at least twice, in a group above the categories while "All" shows. It does not change after a log, so no row moves under your finger. An archived chore drops out. 5 new tests; tried in Chrome on the Demo Household (a log from the group, then Undo).
- One list on the Household page: each person with their points, a bar, their role and the "⋯" actions, so the names show once. It stays when nobody has points yet, so the roles can still be changed. After an action the focus goes to the "Points" heading. The bars line up, also when only some rows have a "⋯". `HouseholdSection` is gone; its tests moved to `household/household.test.jsx`. Tried in Chrome in light and dark, and at 320px.
- `/group/points` sends each member's role too, so the list needs no merge with `/group` in the browser. 1 backend test changed.
- Fixed from a user test: a role change shows at once in the Household list. The chore list waits for "Your usual" and the points, so no row jumps after it shows. An archived chore no longer takes a "Your usual" place. The profile's "Your usual" uses the same rule as the chores page. A name of only spaces on register gets a clear message, not the server's. The points error says the top number. 8 new or changed tests, each failed on the old code.
- Fixed from the code review: with no categories, an "All chores" heading under "Your usual" keeps the rest from looking like part of it. A failed points load no longer hides the invite code and the household details, and the other way round. The profile's "Your usual" leaves out archived chores. A role change keeps the page where it was (the focus moves to the heading without a scroll). 4 new and 1 changed frontend tests, each failed on the old code. Tried in Chrome with Playwright as an iPhone 13 and on a desktop, in light and dark.
- Changed, to keep the points fair: at most 100 points for a chore or an option, and at most 10 in one log, in the API and the forms. A second option with the same name on one chore is refused, "Push" and " push " too, also against an archived one. Quick taps on the same chore send one log: taps in the second after a log are ignored. 9 new and 5 changed backend tests (200 in all), 8 new and 3 changed frontend tests (156 in all). Each test of a fix failed on the old code. Tried in Chrome with Playwright as an iPhone 13 and on a desktop, in light and dark.
- Changed: the amount in the log panel is a plain number in the middle between − and +, not a number field. Only the buttons change it, so it is always 1 to 10. A screen reader reads the new number.
- Fixed after a check of the docs: the README had the guess limits wrong (now per email and address, per address, and per user) and said an admin can delete a task for good (only the owner can). It now says Docker and CI have not run yet. The REST Client file has the password, email and delete-account requests. `isOwner` in deleteCompletion is now `isOwnLog`, since "owner" is a role.

## 2026-12-09

- A browser that blocks site data, or has full storage, no longer shows a blank page or logs in the wrong account. The token and the theme choice are read and saved in `try/catch`: the login then lasts until the page closes, and the system setting picks the theme. The theme script uses `let` and `const`, not `var`. 3 new tests.
- One name rule for households, categories and chores (`models/nameField.js`): a name of only spaces or a number is refused, and spaces around it are removed. A priority sent as a list gets 400, not 500. 4 new tests.
- A new password over 72 bytes is refused: bcrypt reads only the first 72. A root `.gitignore` keeps a `.env` anywhere in the repo out of git.
- The name rule now covers option labels and usernames too, a list is refused as points, and a time zone is saved in its real spelling ("europe/oslo" becomes "Europe/Oslo"). 174 backend tests.
- Full review: code review, security check, UI review and a user test. The fixes still open are under Now in `PLAN.md`. Dropped: a race between deleting an option and logging it (the option row lock makes the log wait).
- A password change logs out every other phone (`tokenVersion` on the user and in the token). The phone that made the change gets a new token and stays logged in. Tokens from before this change get 401 once: log in again. 3 new tests.
- Rate limits (`express-rate-limit`) and security headers (`helmet`): 10 wrong passwords or invite codes in 15 minutes per address, 10 new accounts in 15 minutes, 300 requests a minute. Right tries don't count, so a household on one Wi-Fi is not locked out by its own logins. 3 new tests.
- The message after a log moved to the top and no longer closes by itself: a late tap on Undo, as it closed, logged the chore under it. It has a close button, says "Undid Dishes." after an undo, keeps an error on screen, and drops Undo when the same log is undone in "Last 7 days". An admin removes someone else's log with a confirm ("Remove Mia's Dishes? They lose 4 pts."); your own logs keep one-tap Undo. Busy buttons use `aria-disabled`, so the focus stays. 4 new tests, tried in Chrome in light and dark.
- Later the same day: the message closes itself again after 8 seconds, and a ring on its close button empties to show the time left. A tap on the message keeps it open; a mouse on it or the keyboard focus in it pauses the ring; an error stays. The box, Undo and × were measured in Chrome: Undo and × are both 44px, and the × has the same 10px gap on every side, because the round box takes its radius from the × circle plus the padding.
- Every task answer (create, update, archive, reactivate, the archived list) has the task with its options and its category, like the list. 1 new test.
- The API and the test setup read `DB_PORT` (empty means 3306), so a MySQL container on another port can be reached. Checked with a wrong port (the tests stop) and the right one.
- Accessibility: every error and status line stays on the page and only its text changes (`ErrorMessage`, `StatusMessage`), so screen readers read it. Busy buttons use `aria-disabled` and the focus never gets lost: it goes back to the button that opened a form or a confirm step, or to the section heading after a row goes away. Each page has its own tab title, and its `h1` takes the focus after a tab change. A field that fails a check is marked for screen readers. `scroll-padding-bottom` keeps a focused element out from under the tab bar.
- Small UI fixes from the review: busy delete buttons; the category delete asks first (`ConfirmStep` moved to `components/`); a slow `/auth/me` answer after a log out is ignored; Owner and Admin pills the same size; "−" off with an empty amount; the third points color is yellow; the edit page shows "Try again" when loading fails; "Copied" turns back after 3 s; "…", "×" and "4–6 pts"; category headings are h2; long names wrap; the points reload after a removal or a new time zone; a pasted invite code with spaces works; "Joining…" never sticks; "No points yet this week." at 0 points; Log buttons line up on every row. Then `/simplify`: `FormField` takes `errorId`, `.button-danger`, one `checkOption`. 129 frontend tests.
- Validation messages read like a sentence: no "Validation error:" in front, and no code names ("Points must be...", not "basePoints must be..."). The email and the amount got their own messages. 1 new test.
- Fixes from the code review:
  - Wrong tries no longer lock out a whole home. Login counts per address and email; join, password and email change count per user, each route on its own. Before, 10 wrong invite codes from a kid locked everyone on the Wi-Fi out of login, also with the right password. 3 new tests.
  - A password change no longer logs this phone out when a request with the old token was still on its way. The app logs out on a 401 only when the token it sent is still the saved one. 1 new test.
  - Two password changes at the same moment: the second one now waits and gets "Your current password is wrong.". The check and the change run in one transaction with the user row locked. Before, both passed and both wrote `tokenVersion` 1, so the first phone's token kept working with a password that was gone. 1 new test.
  - A task answer reads the task by its id and the household, like every other query, and gives 404 when the task was deleted at the same moment (before: 200 with an empty task). 1 new test.
  - An empty error or status line stays in the accessibility tree: it is out of the flow (`empty:absolute`), not `display: none`, so a screen reader reads its first text too. 4 new tests.
  - Browser Back to the first page puts the focus on its `h1` again. Only the very first page view keeps the browser's own start. 1 new test.
  - Not a bug, kept as it is: when `tokenVersion` ships, every phone is logged out once, because older tokens have no `ver`. Noted under "Before a deploy" in `PLAN.md`.
- New form rule in `CLAUDE.md`: the API checks every value and the app shows its text; the browser checks only what a person gets wrong by hand. The last API texts with code names now use the app's words: "Pick which one you did.", "This chore needs a note.", "The amount must be...", "The time must be from the year 2000 up to now.", "The chore needs points, or options with points.". A wrong name gets one sentence ("Chore name can't be blank."), and the amount has one check, not two. 1 new test.
- Prettier in `frontend/` takes `endOfLine: "auto"`, so a checkout with CRLF line endings passes `prettier --check`.
- A log made at the same moment as its chore or option is deleted gets 404 "This chore or option was just deleted. Reload and try again." Before: 500 when the delete came right after the write, or 400 with the wrong text when it came before. 3 new tests.
- Login has a looser extra limit per address: 50 failed tries in 15 minutes, on any emails. Before, one address could try 10 passwords on every email. Right tries, and tries the limit per email already blocked, don't count. 1 new test.

## 2026-12-08

- Added this devlog and `PLAN.md`. Moved the open work from `backend/CLAUDE.md` to the plan.
- Full code review of `backend/`: 9 findings. Fixed 5:
  - The API and the tests could not log in to MySQL 8 (`caching_sha2_password` without TLS). Allowed the key fetch for a database on localhost only (`config/mysqlAuth.js`).
  - A port in use now stops the start with code 1. Before, it said "Server running".
  - A required comment can't be blank, and a comment must be text.
  - `PATCH` on an option with `isActive` other than `true` gives 400. Before, it was ignored with a 200.
  - Two error texts had em dashes.
- Minor package updates (express 5.3, mysql2, supertest).
- Rebuilt households (branch `households`):
  - A new account is in no household. It creates one and owns it, or joins one with an 8-character invite code. Only admins see the code, and a new code stops the old one.
  - Roles: one owner, admins, members. Only the owner gives the admin role or hands over the household. Admins remove members, only the owner removes admins, nobody removes the owner.
  - Households are never deleted. The last one out closes it. This removes the race where a join could delete another user.
  - Every membership or role change locks the household row by its id. A test of an owner who leaves while someone joins found a deadlock (500) when the join locked through the invite code. Fixed, and 60 rounds pass.
  - New routes under `/api/group`: show, create, join, leave, rename, new code, remove, role, make-owner, points.
  - Points per member for this week, this month or all time, in the household's time zone (Luxon). The tie order is by name.
  - `completedAt` must be a full time with a time zone. Undo works for 24 hours instead of "the same day".
  - Tasks, categories and completions need a household (403). Deleting a task for good is owner only. The token holds only the user id.
- A second review of the rebuild found that rename and new code had no lock: a demoted admin could still use them, and a closed household could get a live code. Fixed with `lockAsAdmin`. Also: times like `T24:00` are refused, and an empty `completedAt` is no longer read as now.
- `/simplify`: one lock helper per role (`lockAsAdmin`, `lockAsOwner`), shared role messages in `utils/roles.js`, `requireGroup` once for the household routes, a lighter points query, and `createTask` and `complete` in the test helpers.
- Updated the README, `backend/CLAUDE.md` and the request files. 144 tests pass.
- Planned the frontend, and checked the plan against the API code. The rules from that check are in `PLAN.md`: the user comes only from `/auth/me`, a 403 reloads the user, a 401 logs out only when a token was sent.
- Started `frontend/` (Vite, React 19, React Router, Tailwind 4): login, register, a home page that needs login, log out, and a "can't reach the app" screen with "Try again". The look is a fridge whiteboard with a hand-drawn chore chart (fonts Shantell Sans and Atkinson Hyperlegible).
- 17 frontend tests (Vitest and React Testing Library) for `api.js`, the login flow and the guards. Tried in Chrome against the real API: register, reload, log out, wrong password, login, and the API down and back.
- Merged `backend/CLAUDE.md` into one `CLAUDE.md` at the repo root, with a backend part and a frontend part. The frontend rules moved there from `PLAN.md`.
- Added the VS Code task "Demo" (`.vscode/tasks.json`): the API and the frontend in one go.
- Dark mode: the colors are named tokens with a light and a dark value, and the dark one follows the system setting. `darkreader-lock` keeps Dark Reader off the app. Each text and border pair passes WCAG AA in both modes.
- The "no household" page at `/start`: join with an invite code (typed in any case), or start a household with the phone's time zone and see its code with a Copy button. Two new guards send a user with and without a household to the right page. 23 tests. Tried in Chrome against the real API: wrong code, start, copy, and a second account that joins.
- Backend: `GET /api/completions?days=7` returns only the logs typed in during the last 7 days (by `createdAt`, so a late log still shows and can be undone). 152 backend tests.
- The tasks page is the home page now: chores by category with their points, one tap on "Log" for a simple chore, a panel for options, amount, note and an earlier time, "Last 7 days" with Undo for 24 hours, and a message after each log with its own Undo. New `useFetch` hook. 36 frontend tests. Tried in Chrome against the real API with demo chores in the test household "Demo Flat".
- A flaky Vitest error ("failed to find the current suite") came twice. The first fix, a different jest-dom import, was based on a wrong cause: the usual import passes 10 runs in a row. Back to the usual import, and the trap is in `CLAUDE.md`.
- The admin pages. "Manage" in the header, for admins and the owner only (`RequireAdmin` sends others home). `/admin` lists the chores by category with "Edit", the categories (add, rename, delete with a second tap), and the archived chores with "Bring back". Only the owner sees "Delete for good", which needs the exact name typed. `/admin/chores/new` adds a chore with fixed points or "pick one" options in one request. `/admin/chores/:id` saves the fields with one "Save", and each option change at once. The forms check names and points before the API sees them. The tasks page links an admin to "Add the first one" when there are no chores. 62 frontend tests. Tried in Chrome against the real API as owner, admin and member.
- A sun/moon toggle in the header and on the login page. The choice is kept; with none, the system setting decides. Dark mode is now a night-light look, cream on a deep blueberry board, as playful as the light one. Both modes pass AA contrast. 64 frontend tests.
- Looked through the older PHP app for ideas. The best ones are in `PLAN.md` under Next.
- The points page at `/points`: everyone's points for the week, the month or all time, highest first, with "Top" on the leader, "(you)" on your row. The tasks page has a points bar for this week (an idea from the older app): each person's share, a tap opens the points page, and it updates after a log or an undo. 73 frontend tests. Tried in Chrome as the owner and as Sam, in both modes, at 360px.
- A tab bar at the bottom of every page in a household: Chores, Points, and Manage for admins. The header keeps only the logo, the light/dark toggle and "Log out", so it now fits a 320px phone. No underlined text links are left: "Back to..." links are gone, and actions are buttons. 76 frontend tests. Tried in Chrome in a 390x844 phone frame in both modes; no page is wider than the screen at 320 or 360px.
- The Household page at `/household`, the fourth tab: the name and time zone (admins edit both, with every time zone in a picker), the invite code with Copy and "Make a new code" (admins), the people with their roles, and a "You" part with "Log out" and "Leave household". The "⋯" on a person shows only what you may do: the owner makes admins and members, hands the household over and removes; an admin removes members. Every change asks first. "Log out" left the header (the start page keeps it). 87 frontend tests. Tried in Chrome as the owner and as a member, in both modes: Sam was made a member and an admin again, and a leave was cancelled.
- Fixed: the icon of the open tab was invisible (white on white in light mode). A missing space glued two classes together, so the blue pill never showed.
- The profile page at `/profile`, the fifth tab: your initial on a sticky note, your points this week with your place ("2nd of 3"), this month, all time and your number of logs, a streak (days in a row with a log, in the household's time zone) with the last 7 days as ticked boxes, your 3 most logged chores, your last 10 logs, and your name (can be changed) with "Log out". "Log out" left the Household page. The tab bar now shows 5 icons with no labels, like Instagram. 101 frontend tests. Tried in Chrome as a member in both modes, with numbers checked against the API, and a rename and back.
- The Vitest error came back 3 runs in a row from Git Bash, and passed at once from PowerShell. The trap in `CLAUDE.md` now says to run the frontend tests from PowerShell.
- The tabs are now Chores, Household, Manage (admins) and Profile. The Household tab starts with the points board, then People, the invite code, and the name and time zone. "Leave household" moved to the profile page. New icons: a clipboard with a checklist, the podium, sliders and a person.
- Starter chores: "Start with common chores" (ticked by default) gives a new household 16 chores in 5 categories. `npm run load-chores` loads a list into a household that exists. Demo Flat now has the starter set, and its old demo chores are archived. Our own list (the 78 chores of the older app, cleaned up) is ready to load. 158 backend and 102 frontend tests. Tried in Chrome: member and owner, both modes, and a new household with the tick box.
- Room buttons on the Chores page: "All", one per category, and "Other". A tap shows only that room. They wrap onto more lines. A row that scrolled sideways came first (it also stretched the page: a `<fieldset>` and hidden radios, now in `code-mistakes.md`), then a dropdown. The buttons stayed. They now fold like "Last 7 days": a "Category: All" row opens them, and they stay open after a pick. Renamed from "Room": Trash is not a room.
- "Last 7 days" on the Chores page folds open and closed, and is closed at first. A "Last 7 days" button next to the Chores heading opens it and scrolls down to it. Demo Flat is renamed Demo Household.
- Shantell Sans for the names of chores, people and the household. Atkinson stays for details, times, points and forms.
- Change your email and password on the profile page. Both need the current password. A wrong one answers 400, not 401, so the app does not log you out. Passwords need at least 8 characters, also at register. 165 backend and 108 frontend tests. Tried in Chrome with a test account: the new password logs in, the old one is refused.
- Our own household in this PC's dev database, with the home list. The list is cleaned up: 68 chores became 52, in 9 rooms and Other, with "Clean the toilet" added.
- A wrinkled paper background, made in code, in both modes. Dark mode blends it with soft-light: multiply can only darken, and the dark board is near black. Text keeps AA contrast on the darkest and lightest wrinkles.

## 2026-12-04

- Removed comments that only repeat the code, and fixed the ones that were wrong. Only comments changed.

## 2026-12-02

- Added a README. Renamed the API's folder to `backend`, to make room for `frontend/`.
- Ran a full test of the API and fixed 10 bugs:
  - Database down gives 503, also at login and when a connection breaks mid-query. A start with the database down exits with code 1.
  - Wrong input gives 400, a body over 100 KB gives 413, an unknown route gives a JSON 404.
  - Two admins who leave, or two option deletes, at the same moment: fixed with a transaction and a row lock.
  - Ids: "5" is accepted, "4abc" is refused.
  - `npm ci` works. `npm audit --omit=dev` shows no critical or high.
- 127 Jest tests pass. By hand on a scratch database: 90 bad inputs, both races 10 times, database down and back.
- Marked the backend as unlicensed.

## 2026-10-04

- Categories became their own table. Added a central error handler.
- Removed `isStackable`, cooldown and frequency: logging is trust-based. Completions can be logged late, with a past date.
- Moved the rules for groups and completions to `services/`. Task options became editable. Group fixes and stricter models.
- Added automated API tests with Jest and Supertest (102 tests).

## 2026-10-01

- Usernames: 1 to 30 characters, no blank ones.
- Added `backend/CLAUDE.md` with the overview and the review status.

## 2026-09-29 and 09-30

- Replaced the Postman collection with REST Client files, one per feature, in `requests/`.

## 2026-07-05 to 09-18

- First version of the API: auth, groups, tasks, options and completions. Then reorganised and simplified.
