# Devlog

What changed and why, newest first. Open work is in the [plan](../PLAN.md).

## 2026-12-23 - Easier pages

- The chores and the months on Stats are picked from one row that swipes sideways. As a long list that opens, nobody saw what there was to pick before a tap. A mouse gets an arrow at the end of the row, and the arrow keys pick.
- The bar on the points note is full width again, and "See how often" has a line of its own on Stats. The top of Chores is a bit higher for it: about 3 usual chores show without a scroll, not 4.
- A tap on a person opens what you can do right under the name, with its question in the same place. "Invite someone" is a big button, not a small plus.

![Chores by day, one month on Stats by night, a person that is open by day](images/2026-12-23-easier-pages.webp)

## 2026-12-23 - Known before it is sent

- A log is kept on the phone before it goes out. With a slow server, a tap after a change of page made a second log, a reload lost the first one without a word, and a second tab knew nothing of it. Now every page and tab knows it, and the app says "Not logged" only when no answer can come any more.
- "Try again" keeps the time of the first tap: failed at 17:59 and logged at 18:01 is a log of 17:59.
- Without internet, the page stays at the chore you tapped. It jumped to the same chore lower in the list. The bar on the points note is empty until the names of its colors are there.

## 2026-12-23 - Sure what is logged

- A log without internet says "Not logged" with "Try again" until it is there. The red words went away with the internet back, and then the log looked saved. It stays after a reload too, and the app asks the server if it has the log, so a lost answer never makes a second one.
- "Show" is a funnel button that is filled while only a part of the chores shows. In the heading nobody saw it.
- A tap on the open tab loads every page again. "Log it again" keeps the time of the log. On the page of a chore, the period counts for the logs too. The red words at a field go when it is right.

![A log that did not go through by day, only the kitchen by night, one week of a chore by day](images/2026-12-23-sure-taps.webp)

## 2026-12-23 - Log it again

- A wrong log is fixed in place: after a Remove, "Log it again" opens the sheet with the day and the dish filled in. A log goes at most 30 days back, so nobody changes a month that is long over.
- Chores says who did what today ("3× today: Linn 2, Jonas 1"), and who won last month in the first 3 days of a new one. A dish says when it was last made.
- Stats shows one month at a time, and a tap on the open Chores tab loads the list again. The top of Chores is smaller, so 4 usual chores show without a scroll.

![The dishes with their last day, a removed log and its sheet by day, one month on Stats by night](images/2026-12-23-log-again.webp)

## 2026-12-23 - Clear words, safe taps

- A double tap on "Add" could archive a chore, because the page scrolled under the finger. Now the second tap does nothing, and a quick, aimed tap on a dish counts sooner.
- The app says what happened: that you are not in the household any more, that a new password may be saved already, which field the API refused, and what Undo took away.
- The tip on how to log stays until your first log, also for a person who was invited.

![The tip for an invited person and dinner for yesterday by day, Undo and the page after a removal by night](images/2026-12-23-clear-words.webp)

## 2026-12-23 - Safe limits

- One household with endless lists could stop the app for everyone: with 25 loads of such a list at once, the others waited 24 seconds. Now a household has a most of chores and names, far above any real home, and they wait 0.6 seconds.
- Someone who is removed can't come back with the old invite link: the code changes in the same step.
- A name always shows something, a note has the same limit in the API as in the form, and the streaks stay fast with a log from years ago.

## 2026-12-22 - Small fixes from the first days

- "Log in" is at the top of the sign-up page, an account without a household can be deleted, and the page of a chore has Undo for your log of today.
- "Show" on Chores is the phone's own list, like the period. Before, it was a fold with boxes in it.
- Every form says what is wrong in the app's own words, under the field. The browser's bubble came first, in other words.

![The sign-up page and the page of a chore by day, "Show" in edit mode and a wrong email by night](images/2026-12-22-small-fixes.webp)

## 2026-12-22 - Calm pages, fewer taps

- A round check logs a chore, in place of 20 buttons that said "Log". A box with a word is now only for the main action of a page.
- The first days got shorter: "We have a pet" at the start, "Add a chore" at the end of the list, and the chores of the household on top until you have your own.
- It came from trying the app with only a task card: start a home, join it, and log three things late at night. A wrong log an hour later took 4 taps to fix, now 2.

![Chores and Stats by day, People and the settings by night](images/2026-12-22-calm-buttons.webp)

![The start with a pet and the log sheet with Undo by day, the usual chores and a chore with nothing to pick by night](images/2026-12-22-fewer-taps.webp)

## 2026-12-22 - People, and Points as a race

- People has everyone at home, with one way to invite someone. Points has the race: the podium, streaks, prizes and the winner of each past month. Before, two pages were about people, and one was behind a name that few tap.
- MySQL counts the streaks now. The phone did it from every log ever made: 16 MB for two busy years, now 1 KB.

![People and Points by day, the sheet of a person and the settings by night](images/2026-12-22-people-points.webp)

## 2026-12-22 - Dinner in two taps

- "Make dinner" shows kinds, such as Pasta and Pizza, and the dishes are one tap deeper. One list was too long after 8 dishes.
- A new dish finds its kind by its words, in English and Norwegian. First the form on the plate counts, then the main thing: a chicken wrap is a wrap.

![The kinds and Pasta by day, the pencil and the page of the chore by night](images/2026-12-22-dinner-kinds.webp)

## 2026-12-22 - The code in order

- Every rule of the API lives in one kind of place, and the files of the app are in folders by what they do.
- A review of all of it found the bugs that only show when two things happen at once: five edits at the same moment froze the API, and an admin's edit failed while their own log was on its way.

## 2026-12-21 - One look for the same kind of thing

- The period is the heading of its numbers on every page, with the same choices. Before, one look meant "who" on two pages and "when" on a third.
- A chore category gets one of 52 painted pictures by the words in its name, or an admin picks one.

## 2026-12-19 - A README that shows the app

- One command takes the README pictures from the running app, with invented people and a clock that stands still. So a picture changes only when the app does.

## 2026-12-18 - Your own color

- Each person picks one of 8 colors, and the points, bars and logs have it at once. The gold, silver and bronze of the podium went away: gold looked like the person with yellow.

![The 8 colors in the settings by day, and the bars on How often in them by night](images/2026-12-18-your-color.webp)

## 2026-12-18 - The Stats tab

- Stats shows what everyone did, day by day. "How often" and a page for each chore are one tap away.
- It started with notes, counts and links all on one page. That was too much at once, so it opens on what people look for first: the logs.

## 2026-12-18 - Logs you can trust

- A log is never lost and never counted twice, also with a bad connection, a double tap, or two phones at the same moment.
- A chore says who did it last today, and how often: a dog that eats twice a day needs both. A wrong log can be removed for 30 days.
- A late log asks for a day, not a time. The time field started at now, so a chore of yesterday was easy to save as today.

## 2026-12-18 - One Chores page

- Admins set up the chores where everyone logs them, in edit mode. The Manage tab is gone.
- Every chore has one button. On a chore with a list it opens a sheet, and one tap on a name logs it. Buttons for each name on the row were tried first, but with 45 dishes that is a mess.

## 2026-12-17 - Painted pictures

- Each page has a small watercolor, such as the cat that stretches by day and sleeps at night. Two rounds of drawings in code missed that softness.

## 2026-12-16 - On the Home Screen

- ChoreLog opens from the Home Screen like an app. An invite link keeps its code through making an account.
- A deleted account loses its name and email, and its logs stay under "Deleted member".

## 2026-12-10 - A name, and fair points

- The app is called ChoreLog. It had the name of the older app.
- Points have a limit, so nobody wins with one big number. "Your usual" puts your own chores on top.
- Docker and GitHub Actions run it, and from the day after, a real browser clicks through the main flows on each push.

## 2026-12-09 - A first full review

- Wrong passwords and codes are limited, per person and not per home: else a kid who guesses codes locks everyone out.
- Screen readers hear each error, and the focus never gets lost.

## 2026-12-08 - The app itself

- The first frontend, in one day: log in, start or join a household, log chores, see the points, set up the chores.
- Households got one owner, admins and members, so a kid who is a member can't take over.

## 2026-12-02 - A test of the whole API

- Ten bugs fixed: wrong input, a database that is down, and two people who change the same thing.

## 2026-07-05 to 2026-10-04 - The first API

- Accounts, households, chores and logs. Cooldowns went away again: the app trusts people.

---

The long version, session by session, is in the git history: `git show f9e595c:devlog/README.md`.
