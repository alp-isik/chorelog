# Plan

What comes next. Why things are as they are: [docs/decisions.md](docs/decisions.md). What was done: [devlog](devlog/README.md).

## Now

Nothing is half done: everything on `main` works. The next step is a pick from "To decide".

## To decide

Each one needs a choice before it is built.

**In the first days**

1. The first evening takes 3 taps and 4 swipes for 3 logs, because nobody has logged anything and nothing is on top.
2. "Feed" and "Walk" say little on Stats, where no category is near. "Feed the pet" would say more.
3. Someone with an account on a new phone finds "Log in" under the form for a new account, one swipe down.
4. Someone who made an account but is in no household can't delete it: `/start` has no link for it.

**On Chores**

5. Nothing says what is behind the three dots: an amount, a note, an earlier day, and Undo for the rest of the day. The note on top says "for yesterday", and only before the first points of the month.
6. An open check can look like "done already" to someone new. The same note explains it.
7. A row has no arrow, so nothing shows that the name opens a page.
8. "Show" as the phone's own list, also in edit mode, in place of the fold and the chips. They are the last boxes for a pick on a page.

**On the other pages**

9. Undo on the page of a chore too, for your own log of today. Now a remove there takes the pencil first.
10. Your name on the card with your color, not only in the settings.
11. The headings of the 4 tabs do not start at the same height (110 to 143 px): Chores has the household's name over it, Points the podium beside it.
12. A chore that was never logged says "Nothing logged yet." twice on its page.

**Under the hood**

13. Register tells if an email has an account ("That email is already registered."). Login does not. Decide if that is fine for a household app.
14. Ask for `/auth/me` before the script has loaded: about 0.6 s faster on Slow 4G, but it touches the login.
15. Fixed weights of Shantell Sans in place of the variable font: a smaller download, one more package.
16. Wrong fields in a form: the browser's own bubble comes before the words of the app. Pick one for all forms.

## Next

- **Back to Stats after "Show more"** stops at the end of the first page of logs: the later pages do not load again.
- **The limits of the forms** are copied from the API by hand: names, points, passwords. One shared list, or a test that compares them. No form checks that a password has at most 72 bytes.
- **A chore that got the kinds of dinner by mistake** can't lose them, because Other always stays. Now: archive it and add it again.
- **A name that was logged once** keeps its chore a list, also when that log is removed later.
- **After some weeks of real use:** look at the limits (100 points, 10 in one log), and at the dishes under Other. Some dinners fit two kinds, like sushi: add a word only when it is clear.
- **Not checked yet:** a real screen reader (NVDA).
- **The first open of Points** has one frame of 50 to 80 ms on a slow phone, and the floor is 17. It is the first layout of all its text. Without the note, the podium, the cards or the second font it stays the same, so there is no cheap fix.
- **A GIF in the README** when the look is final: a log, the points that change, and Undo.

## Before a deploy

- Migrations in place of `sync({ alter: true })`. In them: `giveMissingColors` (a color for old accounts, now run at each start), the real name and email of accounts that were deleted before 2026-12-16, and the index `task_completions_last_log` without `selectedOptionId`.
- Hosting: Railway with its MySQL, EU West. Sign its data agreement (DPA) before real people's data goes in.
- Express `trust proxy` for that host. Without it all users share one address, and so one limit.
- The token in an httpOnly cookie, not in `localStorage`, so a script on the page can't read it. In the same change: protection against requests from other sites (CSRF).
- Forgot password, by mail: a link that works once and for a short time. The answer never says if the email has an account.
- A `JWT_SECRET` of at least 32 random bytes, and `CORS_ORIGIN` if the app gets its own address.
- In Docker Compose, a MySQL user with rights on one database, not `root`.
- Load our own chore list: `npm run load-chores -- <email> home`.

## Ideas

- **The household's own pets on Chores:** pick them in the settings (cat, dog, fish, several or none). Each has a few painted poses, one pet a day, and prints that fit it. With no pet a broom and dustpan, or a robot vacuum for a home that has one (painted already: `no-pet-options.png` in `art-source/`).
- **The logo changes with the season.**
- **A calendar of gym days**, and a card with the year in review.
- **A jump to a day on Stats**, for a household with months of logs.
- **A short celebration** when you win a prize.
- **Flag unfair points:** a member says why, and an admin changes them or answers.
- **A reminder** for a chore.
- **A note to the person** whose log an admin removed.
- **Grey shapes while a page loads**, where a load takes longer than a flash.
- **Before and after photos** on a log. Needs uploads, storage and size limits.
