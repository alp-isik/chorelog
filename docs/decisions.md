# Decisions

What was decided on purpose, and why. Don't "fix" one of these without asking. The look has its own page: [look.md](look.md).

## Points

- **Points are never stored.** The API works them out on each read: the points of the picked name, or of the chore, times the priority (low 1, medium 2, high 3), times the amount. When a chore gets more points, its old logs get them too. The streaks, the prizes and the winners come from the logs in the same way, so a removed log takes its day back, and a past month can get another winner.
- **Fair limits:** at most 100 points for a chore, and at most 10 in one log. For more, log it again.
- **An amount of 3 counts as 3**, in the points and in the counts: 3 trash bags are 3 times the work. Days stay days: a streak needs one log a day.
- **One period for the points.** The note on Chores and the Points page share one pick, so they never show two numbers for one fact. It starts on this month: a race that starts again is more fun than a total that never moves. How often and the page of a chore start on all time, because a quiet week says little.
- **Each number shows in one place.** Chores is to log, Points is who is ahead, Stats is what was done, People is who lives here. The same number on several pages was too much to read.
- **A prize stays won**, also when the streak breaks: the longest streak wins it. A new household starts from zero, because who leaves a home may want nothing from it to follow.
- **"Nora won December" is on Chores for 3 days, with no number.** Most people open only Chores, so nobody saw who won. The note is a link to Points already, so the line has no link of its own. Someone who lives alone has no race, as on Points.
- **Nobody on the first 3 places is left off the podium.** After a tie it can have 4 steps or more. Past winners work the same way: a tie has both, and someone who left keeps their months, in grey.
- **Someone who lives alone** sees an invitation in place of a race of one.

## Logging

- **The app trusts people.** No cooldowns, and no block when someone else did the same chore today: a dog eats twice. The app says it ("Maya did it too, at 18:20."), and the person decides.
- **One tap logs 1, now, and only the round check does it.** The name opens the page of the chore: one tap must not do two things. A check, not a plus, because a plus adds a chore. It is open, not filled, because filled looks like "done already".
- **A row does not explain itself.** Nothing says that the three dots hold an amount, a note, an earlier day and Undo, that an open check is "to do", or that the name opens a page. One tap shows it, and a word or an arrow in 20 rows would make the list loud. The note on top says it until your first log, in the place of the names (a line of its own stayed empty after the log), and never again: a new month without points is not a new start. A person who moves to a new household reads it once more there.
- **The top of Chores is small**, so 3 usual chores show without a scroll, also with the bars of the browser. It showed 4 with a funnel button and a short bar next to the period. The choices and the bar over the full width of the note have a line of their own again: they are easier to read and to use, and that is worth one chore. The name of the household is only on People: it said nothing new here, and it was a second way to the same tab.
- **The three dots stay in the row.** They are the only way to an amount, a note or an earlier day, and a late log is common.
- **The first evening has a few swipes more.** Nobody has logged anything yet, so nothing can be on top. After the first logs, "Usual at home" is.
- **Three ways back from a wrong log:** Undo in the row for 8 seconds, for a wrong tap. Undo in the log sheet and on the page of the chore for the rest of the day (your own last log). And Remove in edit mode on Stats or on the page of the chore for 30 days (your own logs, and for an admin all of them). Remove asks first. There is no edit form: after a Remove of your own log, its place offers "Log it again", which opens the log sheet with the day, the dish, the amount and the note filled in. On the same day it keeps its time too: only what was wrong changes. The offer goes away with the next remove and with edit mode. An older day than the limit, an archived chore and someone else's log have no offer. After 30 days the history stays as it is.
- **A note has at most 500 characters**, in the form and in the API: a longer one fills the whole page of logs. An older, longer note still shows.
- **A late log has a day, not a time.** Nobody needs the minute, and a time field that started at now put yesterday's chores on today. The app sends 12:00 in the household's zone, and a log at noon sharp shows no time. A log of today sends no time, so a phone with a wrong clock does not matter. Only a log that is logged again on its own day sends the time it had. A second try says how many seconds ago the first tap was, not when, for the same reason.
- **A log can be at most 30 days back.** Further back it changes the winner of a month that everyone saw, and nobody notices. A script that fills a throwaway database can go further (`OLD_LOGS=on`).
- **The same log sent twice is one log.** A lost answer looks like a failed log. So each new log and chore carries a random `requestId`, and a second try sends the same one: a log however late, a chore for 10 minutes. The app never guesses from the list if a log was saved, because your log from another phone looks the same: it asks the API for the one with that id. An edit sends only the fields that changed, so two admins can change one chore at the same time.
- **A log is kept on the phone before it is sent**, not after it failed. Else a reload during a slow answer lost it without a word, and another page or tab did not know it and made a second one. While it is on its way, at most 18 seconds, the check is filled and ignores taps, and the row says nothing: "Not logged" can still turn out wrong. After a reload the app asks the API for it at once, and once more when that time is over.
- **A failed log stays on its row, and the app does not send it later.** When the red words went away with the internet back, the log looked saved. A log that is sent by itself would come at a time nobody chose, and maybe next to a second one. So "Not logged" stays with "Try again", also after a reload, until the API has the log or refuses it. The price: a log that you do not want any more goes with "Try again" and Undo.
- **One log can wait per chore, and it goes first.** While it waits, each tap on the chore is its second try, and the log sheet opens with what it holds. It keeps the time of the first tap, also when "Try again" comes after midnight. If the first try was saved and you changed the amount after it, the app says so and logs nothing: only you know if you meant one log or two.
- **"Your usual" keeps its places**, so a thumb that knows the place hits the right chore. A chore passes another one only when it is 3 logs ahead, and the list loads once per visit. Until a person has 3 usual chores, the ones that the household does most fill it ("Usual at home").
- **The row says who did it, only for today.** Older days would make the list noisy: Stats has them. One person has the time of the last log. When more people did it, each one has a count in place of the time: "Jonas, 14:12 3× today" read as if Jonas did all 3.

## Lists and dinner

- **A list is for "pick one"**, like Push, Pull or Legs. Things that happen together are separate chores in one category.
- **A chore with a list has one button too, and the names are in a sheet.** Buttons for each name on the row were tried: with 45 dishes that is a mess.
- **Everyone adds names, admins change them.** A member never sets points. A chore with an open list can be logged without a name: who does not want to name the dish must still be able to log. A list that an admin made fixed needs a pick, because the pick is the point of it.
- **A name follows the points of its kind or its chore until an admin gives it its own.** Else a change of the chore would leave the old points on every dish.
- **The first name gives a chore a list. When the only name goes and nobody logged it, the list goes too:** the name was a mistake, and the chore logs with one tap again.
- **"What was it?" shows only where there is something to pick:** a list, or ideas of the app (the gym, breakfast, lunch). The price: on every other chore a member can't start a list, only an admin with the pencil. The API refuses it too, so one member can't take the one tap away from everyone.
- **Dinner has two levels: at most 8 kinds on the first screen, with the dishes under them.** One list of 40 dishes was too long. A kind can be logged without a dish. The kind comes before the log: to log first and then ask "Which one?" saves no tap. Only dinner has kinds: every other list is short.
- **A name says when it was logged last, a kind does not.** "Pasta yesterday" is known before the sheet opens. Which pasta it was is the question.
- **A dish goes by its form, then by its main thing.** A chicken wrap is a wrap. A word that is not clear is not in the list of words: under Other is better than wrong.
- **A new chore with "dinner" in its name asks with a tick box if it wants the kinds**, because the app can't know that "Clean up after dinner" does not.
- **The common chores have no dishes and no gym:** those differ per home. The pet chores are a tick box that is off, because a home without a pet would have to clean up. They are "Feed the pet" and "Walk the dog": on Stats no category is near. A home that started with "Feed" and "Walk" keeps those names.
- **At most 300 chores, 200 names on a list, and 2000 names on all lists of a household.** No real home comes near it (a long dinner list has 60 names). Without it, one account with endless lists could stop the app for everyone. Archived chores and removed names count only in the 2000, because the API still reads them.
- **Two chores may have the same name.**

## People and households

- **Each person has their own account, and is in one household at a time.** Not one login with profiles in it: everyone logs on their own phone. Joining goes by code, because an id would let anyone in.
- **One owner, admins and members.** Only the owner makes admins and hands the household over, so two admins can never remove each other, and a kid who is a member can't take over. The owner can't be removed, and must hand over before leaving.
- **The last one out deletes the household**, with its chores, logs and notes, also with the delete of their account. Before, it stayed for good, and nobody could open it or ask for its delete. The law (GDPR) wants a reason to keep what people wrote, and nobody can read it any more. There is no way back, so the question before it says so. The API deletes only when the request says that the person read that (`deletesHousehold`): an owner can hand over and leave while a member still looks at "Your logs stay". The households from before that nobody was in are gone too.
- **What you can do with a person opens under their name**, with its question in the same place, not in a sheet: you see who it is about, and the way back is a second tap. One person is open at a time.
- **A trial is a real household with invented people**, not a demo with data in the browser: what a visitor sees is the app itself, and there is no second one to keep up to date. Each visitor has a new one, so nobody meets what a stranger typed.
- **No real person is ever in a trial.** It has no invite code, and its visitor can't leave it, or set an email or a password. So its delete, with all its people, can never take the account of someone.
- **A trial does not become an account.** Its people and logs are invented, and nobody wants them in their own home.
- **A trial ends after 24 hours, also after a restart of the server.** The time stands in the database, and the server looks at its start and every 10 minutes. At most 10 in a day from one address, and 200 at the same time, so nobody can fill the database with them.
- **"Invite someone" is a big button in words** under the people. It is the main action of the page, and a small plus did not say what it adds.
- **Only admins see the invite code.** A member reads who to ask. The code gives the name of the household without a login, and nothing else, so the page of an invite link can say who invites. When an admin removes someone, the code changes by itself: the old link is still in that person's chat. After a leave it stays, because that person was not sent away. A code has no vowels and no digits that look like one, so it can't spell a word. No QR code: the share menu of a phone sends the link straight to a chat, and a computer copies it.
- **A name shows something, and only what it says.** Characters that nobody can see are taken out, not refused: a name pasted from a phone often has some. Without this rule, a person or a chore could have an empty name, or one that turns the text around it.
- **One color per person.** The color says who it is, so a taken one can't be picked. It is saved with the account: by the order of the people, one new person would change the colors of the others. A letter or a name is always next to it. From the 9th person on, the colors come round again.
- **Archive, don't delete.** A chore or a name that was logged, and an account, stay in the database, because the logs need them for their points. A deleted account loses its email, its password and its name ("Deleted member"), and the person can register again. Only the owner deletes a chore for good, with its history, after typing its name. The one delete of more is the household itself, when nobody is left in it.

## Pages

- **A phone where nobody logged in before opens on "Make an account".** It remembers that there was a login, never whose. "Log in" is at the top of that page, and only there: under the form, someone with a new phone did not see it.
- **"Try it without an account" is at the top of that page**, before the form: who only wants to look does not scroll past one. It is not there for someone with an invite, who came to join a real home. After a trial, the phone still counts as new.
- **"Make an account" says when an email has an account**, and the login does not. A person who forgot needs to know it, and that someone has an account in a chore app is no big secret.
- **A forgotten password: one mail with a link.** It works once, for 30 minutes, and a newer one stops it. After it the person is logged in, and every other phone is logged out: maybe someone else knew the old password. The page never says if the email has an account, only that a mail comes if it has one.
- **The mail is plain text, and has no name in it.** Every mail app shows it. And anybody can make an account with the email of someone else, so a name could be a message to that person.
- **The privacy page says what the code does, in short lines.** From "Make an account" it opens in a new tab, so nothing typed is lost.
- **An account in no household can be deleted on `/start`**, with the steps of the settings. It is a quiet link: nobody comes there for it.
- **Your name changes only in the settings**, not on the card with your color: one place for it, and people change it once.
- **Admins set up the chores on Chores, in edit mode.** One list for logging and setting up, so the search and the row of choices serve both. Archive does not ask, because "Bring back" is there.
- **A page to look at has no buttons in its rows.** One pencil turns on edit mode, in the same spot and with the same look on every page. The room for the buttons is always there, so no row moves.
- **Many choices are a row that swipes sideways**: which chores show, and the month on Stats. As the phone's own list, behind a funnel or a word, 15 names covered the page, and nobody saw what there was to pick before a tap. The heading of the page stays the same, and the row says what shows. A search on Chores looks in all chores, so the row says "All" while it is open, and a pick closes it.
- **The period is the heading of its numbers**, with the same choices on every page. It is the phone's own list, because it has only six. The note on Chores has no "Pick dates": it has no room for the fields. A range of dates is not remembered, because next week its numbers would look wrong.
- **"See how often" has a line of its own on Stats**, over the picks of the list. Next to the heading it looked like a part of it.
- **"What it was" says who, in one small line under each name**: "Nora 6, Elias 2". A bar in every row was too loud. When one person did all of a line, only the name shows, because the count is next to it. When one person did the whole chore, there is no line: "Who did it" says it already.
- **The list on Stats has a pick of a month, not of a period.** It counts nothing: the pick is a jump to the days of one month, so "today" or "this week" would only cut the top off the list. Only months with logs are in it, and a household with one month has no pick.
- **The period on the page of a chore counts for everything under it**, also the logs: a pick that changed only the numbers read as broken. Who did it last and your log of today stand above it, and stay.
- **The page of a chore stays under the tab it was opened from.** A tap on tab 1 must not land on tab 3.
- **A wrong field gets the words of the app**, under it, and the focus goes there. The browser's own bubble has other words in each browser, often in another language than the app.
- **A second tap is ignored by what changed under the finger**, one rule for the whole app, also when the page scrolled and an older button came there. Pauses per button made quick, aimed taps do nothing. The time is 0.35 seconds: a phone counts two taps up to 0.3 seconds apart as a double tap, and with half a second a quick tap on a dish did nothing.
- **The shares of a chore add up to 100%.** So with three equal parts, one shows 34% and two show 33%.
- **Chores that nobody ever logged come last in "Not done in a while"**, under their own heading. On top they hid what was really forgotten.
- **A sheet with typed text asks before it closes**, also with the phone's Back. A pick or a search is one tap to do again, so it does not ask.
- **A request stops after 15 seconds, and says so.** The API may have done the work, so every save is safe to send again.
- **An open page loads again when the app comes back to the front**, and each tab also with a tap on it while it is open. No polling: it costs battery, and a row must not change while someone reads it.
- **Counts are "4×" everywhere.** Days and months are in English on every phone, like the words around them. The clock follows the phone.

## Technique

- **React, plain JavaScript and `fetch`.** No TypeScript, axios or React Query: the app is small enough without them.
- **MySQL, not SQLite:** the app locks single rows when two people change the same thing.
- **MySQL counts the streaks, not the phone.** The phone needed every log ever made for it: 16 MB for two busy years, now 1 KB.
- **Every moment is stored in UTC, and a day is the household's day.** So everyone sees the same scoreboard, also a member who travels.
- **`uuid` stays at 11** (an npm override). From 12 on it is ES modules only, and Jest 30 can't load that through Sequelize.
- **The tables change only with migrations** (umzug), at the start of the API. Sequelize could change them by itself to fit the models (`sync({ alter: true })`), but it can lose data, and nobody sees what it does. A test compares the tables of the migrations with the models, so no migration is forgotten.
- **The first migration leaves tables that are there alone.** So a database from before the migrations keeps its rows, with no step by hand.
- **A migration that fails stops the start.** The old tables with new code would give errors later, on some page. MySQL can't take back a change of a table, so each file makes one change.
- **60 frames a second is the floor**, also for the scroll, a change of page and a log on a slow phone. `npm run speed` measures it. One known exception: the first open of Points has one frame of 50 to 80 ms on a slow phone, the first layout of all its text, and no cheap fix was found.
- **One server for the app and the API.** Express serves the built app, from one Docker image. One address needs no CORS (so there is no setting for it), and the login cookie stays on one site. In development the app still comes from Vite, which shows each change at once.
- **An unknown address gives the app, but one under `/api` or with a dot in it gives a 404.** The app must get JSON from the API, and a page in place of an old script fails with an error that nobody understands.
- **The script for light and dark stays in `index.html`**, and the security policy knows it by its hash. In a file of its own it would be one more request before the page can draw. The API works the hash out from the build when it starts, so nobody has to copy it.
- **`TRUST_PROXY` is a number, and off until it is set.** The limits count per address. Without a proxy, anybody can send a made-up address in a header, and get new tries with each one. With a number too high, the same.
- **The login is a cookie that no script can read** (httpOnly), and no answer has the token in its text. In `localStorage`, one bad script on the page could take the login of a person. It is the only way in: a second one, in a header, would be a second thing to keep safe.
- **The cookie is `SameSite=Strict`**, and still an invite link from a chat works: the page needs no login, and its requests come from our own site. The API checks the site of every change too, as an old browser may not know `SameSite`.
- **"Log out" needs an answer from the API**, because only the API can take the cookie away. Without one, the person stays logged in and reads why. "Log out" ends the login on this phone only, not in the database: for a phone that is lost, there is "Log out everywhere".
- **The API answers a forgotten password before it looks for the account.** So the time says nothing about the email either. The limit per email counts for one with no account too.
- **The database has only a hash of the token in the link**, so who reads it can't use the link. In the address, the token stands after the `#`: a browser never sends that part, so it is in no log.
- **The address in the mail comes from `APP_URL`, never from the request.** A made-up `Host` header would send the token to another site.
- **Mails go by SMTP** (nodemailer), so the mail service can change with no new code. Only over an encrypted connection. With no settings, a PC writes the mail to the log. A host does not, as the link is a key: it says so at the start, and the page that asks for a link says that it can't send mails.
- **What only the owner of the site can decide on the privacy page** (who runs it, the host, the mail service, the lowest age) stands in `frontend/src/privacy/privacyFacts.js`, and nowhere else. The Docker image does not build with a gap in it, so no site goes online without them.
- **The API does not start with a `JWT_SECRET` under 32 bytes.** Who guesses it can log in as anybody. 32 bytes is as long as the signature.
- **No time limit on database queries.**
- **No license, on purpose.** People can read the code, but not reuse it.
