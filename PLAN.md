# Plan

What comes next. Why things are as they are: [docs/decisions.md](docs/decisions.md). What was done: [devlog](devlog/README.md).

## Now

Everything on `main` works. It is not online yet. The list below is what comes next.

## Before it goes live

In this order. The numbers do not change when a step is done, so some are missing. Size: small is a few lines, medium a few files, large many files with their tests.

|     | Step                                                                                                                                                                                                                             | Why                                                                                                                                                                                                                                                                                  | Size  | Who  |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- | ---- |
| 5   | **The account at Scaleway Transactional Email**, with its data agreement (DPA), the domain checked there, and the three `MAIL_` values for the host ([where they are](docs/setup.md#the-mails)).                                 | It sends the link for a forgotten password. Scaleway keeps the email and the subject of each mail as long as the domain is active there: decide if the privacy page must say it.                                                                                                     | small | Alp  |
| 6   | **The gaps of the privacy page**, in `frontend/src/privacy/privacyFacts.js`: who runs ChoreLog with an email for questions, the lowest age, the host and the mail service. The image for a host does not build without them.     | The law (GDPR) asks for them as soon as other people make accounts.                                                                                                                                                                                                                  | small | Alp  |
| 9   | **The host:** a Railway account with a limit on the cost, its data agreement (DPA) signed, and the address: a domain, or a path of one ([how](docs/setup.md#under-a-path)).                                                      | The agreement must be there before the data of real people.                                                                                                                                                                                                                          | small | Alp  |
| 10  | **The first deploy**, with test data only: MySQL in EU West on the private network, with a user that has rights on this one database, a new `JWT_SECRET`, `APP_URL` (also for the build), and `/api/health` as the health check. | It shows what only the real host can show, such as how many proxies `TRUST_PROXY` must count, and if the host sends the files compressed: Express does not, and the script is 620 KB in place of 189. And that the login cookie is `Secure`: it is only when `TRUST_PROXY` is right. | small | code |
| 11  | **Backups** each day and each week, and one put back as a test. Say on the privacy page how long one is kept: deleted data is still in it.                                                                                       | A backup that nobody tried is a hope.                                                                                                                                                                                                                                                | small | code |
| 12  | **The last check on the live address:** the main flows, the limits from two networks, a reset mail, an invite from one account to another. Then empty the test data, and put the link in the README.                             | After this, real people can come.                                                                                                                                                                                                                                                    | small | code |

Good already: a person can change their name and email and delete their account, there is a limit on new accounts, `/api/health` checks the database too, and the API logs no requests and no values of a query.

**Can wait until after:**

- A button to download your own data. Until then, the privacy page says to ask by mail.
- A message when the site is down or gives errors.
- Ask for `/auth/me` before the script has loaded: about 0.6 s faster on Slow 4G. It touches the login.
- After some weeks of real use, look at the limits (100 points, 10 in one log), and at the dishes under Other.

## Next

**What is for dinner tonight, known by the whole household.** Today, the dinner is known only after someone cooked and logged it.

- Anyone picks what it will be, for today: a kind, with a dish if they want, or their own words. Everyone at home sees it on Chores: "Tonight: Tacos, picked by Elias".
- On a computer it stands on the note "Tonight's dinner", on a phone in a small slip at the top of Chores.
- It is only a plan, so it gives no points. One tap on "Made it" logs the dinner, with the points for the person who cooked.
- Anyone can change it or take it away, and the newest pick counts. It is gone the next day.
- Later, if people use it: the days ahead, and a vote between two dinners.

Small things. None of them blocks going live.

- **After "Back to the trial" on an invite**, the trial does not know the code any more: "Join with a code" asks for it again. A tap on the link still has it.
- **The points note on Chores can grow by a line after a log:** with 4 people their names go to a second line, and the list moves down 28 px (`PeopleNumbers` in `PointsBar.jsx`). It happens once in a period, at the first points of a person. An empty line kept free for the names is no fix: then 3 chores do not show without a scroll.
- **A line for the person whose log an admin removed**, the next time they open the app: "Mia removed your log of Dishes." It needs a migration: a removed log is gone from the database, so nothing is left to tell from.
- **Not checked yet:** a real screen reader (NVDA).
- **A GIF in the README:** a log, the points that change, and Undo.

## Ideas

- **The household's own pets on Chores:** pick them in the settings (cat, dog, fish, several or none). Each has a few painted poses, one pet a day, and prints that fit it. With no pet a broom and dustpan, or a robot vacuum for a home that has one (painted already: `no-pet-options.png` in `art-source/`).
- **The logo changes with the season.**
- **A calendar of gym days**, and a card with the year in review.
- **A short celebration** when you win a prize.
- **Flag unfair points:** a member says why, and an admin changes them or answers.
- **Grey shapes while a page loads**, where a load takes longer than a flash.
- **Before and after photos** on a log, also as proof that a chore is done. Needs uploads, storage, size limits, and a line on the privacy page.
- **"Nils joined"** for the person who sent the invite, the next time they open the app.
- **A reminder in the evening** to log what you did: one push message a day at an hour you pick, only when you logged nothing that day, off until you turn it on. It needs the app online, and on an iPhone the app on the home screen.
