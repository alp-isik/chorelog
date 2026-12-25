# Plan

What comes next. Why things are as they are: [docs/decisions.md](docs/decisions.md). What was done: [devlog](devlog/README.md).

## Now

The app is finished: everything on `main` works, and no new features are planned. It is not online yet. The next work is the list below, from step 1.

## Before it goes live

In this order. Size: small is a few lines, medium a few files, large many files with their tests.

| | Step | Why | Size | Who |
| --- | --- | --- | --- | --- |
| 1 | **One server for the app and the API.** Express serves the built app, also for an address like `/points`, from one Docker image. Now the image holds only the API. | One address: no CORS, and the login cookie of step 3 stays on one site. | medium | code |
| 2 | **Migrations** in place of `sync({ alter: true })` in `server.js`. The live database starts empty, so the first one only makes the tables, and `giveMissingColors` can go. | `alter` changes tables by itself at each start, and can lose data. | medium | code |
| 3 | **The token in an httpOnly cookie**, not in `localStorage`, with a log out route that clears it, and a check of the `Origin` on every change. | A bad script on the page can't read the login, and another site can't use it. | large | code |
| 4 | **Settings of the host:** `trust proxy`, and a start that stops when `JWT_SECRET` is shorter than 32 bytes. | Without the first, all visitors count as one address and share one limit, also the one on new accounts. A short secret can be guessed. | small | code |
| 5 | **Forgot password, by mail:** a link that works once and for a short time. The answer never says if the email has an account. | Without it, a forgotten password is a lost account. | medium | code; Alp: the mail service |
| 6 | **A privacy page**, linked from "Make an account" and the settings: what is stored, who sees it, which companies hold it, for how long, from what age, and how to see or delete it. | The law (GDPR) asks for it as soon as other people make accounts. | small | code; Alp reads it |
| 7 | **Delete a household when the last person leaves**, with its chores, logs and notes. Now it stays for good, and nobody can open or delete it. This changes a [decision](docs/decisions.md#people-and-households). | Data of people may not stay without a reason. | medium | code; Alp decides |
| 8 | **Try it without an account:** a button that opens a household with invented people, a new one for each visitor, deleted after a day. The one of the README pictures can fill it. | A visitor who only wants to look will not make an account, and a new household is empty. | medium | code |
| 9 | **The host:** a Railway account with a limit on the cost, its data agreement (DPA) signed, and the address. | The agreement must be there before the data of real people. | small | Alp |
| 10 | **The first deploy**, with test data only: MySQL in EU West on the private network, with a user that has rights on this one database, a new `JWT_SECRET`, and `/api/health` as the health check. | It shows what only the real host can show, such as how many proxies `trust proxy` must count. | small | code |
| 11 | **Backups** each day and each week, and one put back as a test. | A backup that nobody tried is a hope. | small | code |
| 12 | **The last check on the live address:** the main flows, the limits from two networks, a reset mail, an invite from one account to another. Then empty the test data, and put the link in the README. | After this, real people can come. | small | code |

Traps for step 1: `helmet` blocks the script in `index.html` that sets light or dark before the page draws, so it needs its hash in the policy or a file of its own. And an unknown `/api` address must still answer in JSON, not with the app.

Good already: a person can change their name and email and delete their account, there is a limit on new accounts, `/api/health` checks the database too, and the API logs no requests and no values of a query.

**Can wait until after:**

- A button to download your own data. Until then, the privacy page says to ask by mail.
- A message when the site is down or gives errors.
- Ask for `/auth/me` before the script has loaded: about 0.6 s faster on Slow 4G. It touches the login, so not before step 3.
- After some weeks of real use, look at the limits (100 points, 10 in one log), and at the dishes under Other.

## Next

Small things. None of them blocks going live.

- **Back to Stats after "Show more"** stops at the end of the first page of logs: the later pages do not load again.
- **The points note on Chores can grow by a line after a log:** with 4 people their names go to a second line, and the list moves down 28 px (`PeopleNumbers` in `PointsBar.jsx`).
- **The limits of the forms** are copied from the API by hand. A test that compares them, as `chorePoints.test.js` does for the points. No form checks that a password has at most 72 bytes: the API refuses it.
- **Not checked yet:** a real screen reader (NVDA).
- **A GIF in the README:** a log, the points that change, and Undo.

## Ideas

- **The household's own pets on Chores:** pick them in the settings (cat, dog, fish, several or none). Each has a few painted poses, one pet a day, and prints that fit it. With no pet a broom and dustpan, or a robot vacuum for a home that has one (painted already: `no-pet-options.png` in `art-source/`).
- **The logo changes with the season.**
- **A calendar of gym days**, and a card with the year in review.
- **A short celebration** when you win a prize.
- **Flag unfair points:** a member says why, and an admin changes them or answers.
- **A note to the person** whose log an admin removed.
- **Grey shapes while a page loads**, where a load takes longer than a flash.
- **Before and after photos** on a log, also as proof that a chore is done. Needs uploads, storage, size limits, and a line on the privacy page.
- **A reminder in the evening** to log what you did: one push message a day at an hour you pick, only when you logged nothing that day, off until you turn it on. It needs the app online, and on an iPhone the app on the home screen.
