# Plan

What comes next. Why things are as they are: [docs/decisions.md](docs/decisions.md). What was done: [devlog](devlog/README.md).

## Now

Nothing is half done: everything on `main` works. The next step is a pick from "Next" or "Ideas".

## Next

- **Back to Stats after "Show more"** stops at the end of the first page of logs: the later pages do not load again.
- **The limits of the forms** are copied from the API by hand: names, points, passwords. One shared list, or a test that compares them. No form checks that a password has at most 72 bytes.
- **A chore that got the kinds of dinner by mistake** can't lose them, because Other always stays. Now: archive it and add it again.
- **A name that was logged once** keeps its chore a list, also when that log is removed later.
- **After some weeks of real use:** look at the limits (100 points, 10 in one log), and at the dishes under Other. Some dinners fit two kinds, like sushi: add a word only when it is clear.
- **The points note on Chores can grow by a line after a log:** with 4 people their names go to a second line, and the list moves down 28 px (`Names` in `PointsBar.jsx`). On a screen of 390 x 660 the 3rd usual chore is then a third under the tab bar.
- **Not checked yet:** a real screen reader (NVDA).
- **The first open of Points** has one frame of 50 to 80 ms on a slow phone, and the floor is 17. It is the first layout of all its text. Without the note, the podium, the cards or the second font it stays the same, so there is no cheap fix.
- **A GIF in the README** when the look is final: a log, the points that change, and Undo.
- **A reminder in the evening**, after the deploy, to log what you did: one push message a day at an hour you pick, only when you logged nothing that day, off until you turn it on. It needs the app online (https), and on an iPhone the app on the home screen.

## Before a deploy

- Migrations in place of `sync({ alter: true })`. In them: `giveMissingColors` (a color for old accounts, now run at each start), the real name and email of accounts that were deleted before 2026-12-16, and the index `task_completions_last_log` without `selectedOptionId`.
- Hosting: Railway with its MySQL, EU West. Sign its data agreement (DPA) before real people's data goes in.
- Express `trust proxy` for that host. Without it all users share one address, and so one limit.
- The token in an httpOnly cookie, not in `localStorage`, so a script on the page can't read it. In the same change: protection against requests from other sites (CSRF).
- Forgot password, by mail: a link that works once and for a short time. The answer never says if the email has an account.
- A `JWT_SECRET` of at least 32 random bytes, and `CORS_ORIGIN` if the app gets its own address.
- In Docker Compose, a MySQL user with rights on one database, not `root`.
- Ask for `/auth/me` before the script has loaded: about 0.6 s faster on Slow 4G, but it touches the login.
- Load our own chore list: `npm run load-chores -- <email> home`.

## Ideas

- **The household's own pets on Chores:** pick them in the settings (cat, dog, fish, several or none). Each has a few painted poses, one pet a day, and prints that fit it. With no pet a broom and dustpan, or a robot vacuum for a home that has one (painted already: `no-pet-options.png` in `art-source/`).
- **The logo changes with the season.**
- **A calendar of gym days**, and a card with the year in review.
- **A short celebration** when you win a prize.
- **Flag unfair points:** a member says why, and an admin changes them or answers.
- **A note to the person** whose log an admin removed.
- **Grey shapes while a page loads**, where a load takes longer than a flash.
- **Before and after photos** on a log. Needs uploads, storage and size limits.
