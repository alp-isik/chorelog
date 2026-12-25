# The API

A REST API in Express 5 on MySQL. How to start it: [setup.md](setup.md). Why it works this way: [decisions.md](decisions.md). A household is a `group`, a chore a `task`, a name on its list an `option`, a log a `completion`.

## For every route

- **Login.** Register, login and a password change set the cookie `chorelog_login`, and a browser sends it back by itself. Every route needs it, except register, a new trial, login, log out, the three for a forgotten password, the name behind an invite code, and health. A script reads it from `Set-Cookie`. "Member" below means anyone in a household, "admin" also the owner. Without a household: 403.
- **Only from our own site.** A POST, PATCH or DELETE that a browser sends from another site gets 403 (`Sec-Fetch-Site`, or else `Origin`). A script that sends neither is let through.
- **Scope.** Every query is limited to the household of the user.
- **Errors** are JSON: `{ "error": "..." }`, with a text the app can show as it is. 400 for bad input, 401 for no login or one that ended, 403 for no right to do it, 404 for something that is gone, 409 for a duplicate, 410 for an old link, 413 for a body over 100 KB, 429 for too many tries, 503 when the database is down, 500 for the rest.
- **Limits.** In 15 minutes: 10 wrong logins for one email from one address, 50 from one address, 10 wrong invite codes or passwords for one user, 10 wrong invite codes from one address without a login, and 10 new accounts from one address. 10 wrong links for a new password from one address. In an hour: 3 mails to one email, and 10 asked for from one address. In a day: 10 trials from one address. At most 200 trials exist at the same time: over it, 503. Right tries don't count toward the limits on guessing. And 300 requests a minute from one address.
- **Names and notes.** A name (of a person, a household, a chore, a category, or on a list) needs a character that people can see. It is saved without control characters, direction marks and spaces with no width. Letters of every language, emoji and flags stay. A note has at most 500 characters.
- **Sizes.** A household has at most 300 chores that are not archived, a list at most 200 names that are not removed, and all lists together at most 2000 names, with the removed ones and those of archived chores. Over it: 400.
- **Periods.** `period` is `day` (today), `week` (from Monday, the default), `month`, `year`, `all`, or `range` with `from` and `to` (`2026-12-01`, both days included, in the years 2000 to 2999). The days are those of the household's time zone.
- **Pages of logs.** 30 at a time, newest first. `next` in the answer is the `after` for the next page (`?after=...`), or `null` on the last one. It is a place, not a number, so a new log in between skips nothing.
- **In a trial**, these answer 403: a new email or password, the delete of the account, a leave and a new invite code. It has no invite code, so nobody can join it.
- **Safe to send twice.** A new task or log can carry a `requestId`, a random text. Sent again by the same person, it gives back the first one.

## Account

| Method | Route | Who | What it does |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | anyone | Make an account: `username`, `email`, `password` (at least 8 characters) |
| POST | `/api/auth/trial` | anyone | Open a trial, in the `timeZone` that is sent: a household with invented people, 5 weeks of logs, and a login as its owner. It is deleted after 24 hours |
| POST | `/api/auth/login` | anyone | Log in with `email` and `password` |
| GET | `/api/auth/me` | logged in | My account, with my household, role and color. `group.trialEndsAt` says when a trial is deleted, and is `null` in a real household |
| PATCH | `/api/auth/me` | logged in | Change my `username` |
| PATCH | `/api/auth/password` | logged in | `currentPassword` and `newPassword`. Logs out the other phones |
| PATCH | `/api/auth/email` | logged in | `email` and `currentPassword` |
| POST | `/api/auth/forgot-password` | anyone | Ask for a mail with a link: `email`. The same 202 for every email, before the API looks for the account. 503 when it has no mail settings |
| POST | `/api/auth/reset-link` | anyone | Does the link still work? Its `token`: 204, or 410 |
| POST | `/api/auth/reset-password` | anyone | `token` and `newPassword`. Logs out every phone, and logs in this one. 410 for a link that was used, is over 30 minutes old, or has a newer one |
| POST | `/api/auth/logout` | anyone | Log out this phone: takes the cookie away |
| POST | `/api/auth/logout-everywhere` | logged in | Every login of the account stops working |
| DELETE | `/api/auth/me` | logged in | Delete my account: `currentPassword`. The logs stay, under "Deleted member". For the last one in a household, the same as a leave: `deletesHousehold: true` |

## Household

| Method | Route | Who | What it does |
| --- | --- | --- | --- |
| POST | `/api/group` | no household | Start one: `name`, `timeZone`. `starterChores: true` adds the common chores, `petChores: true` the ones for a pet |
| GET | `/api/group/invite/:code` | anyone | The name of the household behind a code |
| POST | `/api/group/join` | no household | Join with an `inviteCode` |
| GET | `/api/group` | member | The household and its people. Only admins get the code |
| PATCH | `/api/group` | admin | Change the `name` or the `timeZone` |
| POST | `/api/group/invite-code` | admin | Make a new code. The old one stops working |
| PATCH | `/api/group/my-color` | member | Pick my `color`: `blue`, `green`, `yellow`, `orange`, `pink`, `purple`, `teal` or `brown`. 409 when someone has it |
| POST | `/api/group/leave` | member | Leave. An owner with others hands over first. The last one deletes the household with it, and sends `deletesHousehold: true`: else 409, and nothing changes |
| DELETE | `/api/group/members/:id` | admin | Remove a member. Only the owner removes an admin. The invite code changes too: `GET /api/group` has the new one |
| PATCH | `/api/group/members/:id/role` | owner | `role`: `admin` or `member` |
| POST | `/api/group/members/:id/make-owner` | owner | Hand over the household |

## Points and stats

| Method | Route | Who | What it does |
| --- | --- | --- | --- |
| GET | `/api/group/points?period=week` | member | The points of each person, highest first |
| GET | `/api/group/members/:id/top-chores?period=week` | member | The 3 chores that gave a person the most points |
| GET | `/api/group/streaks` | member | For each person: `streak` now, the `longest` ever, and the last 7 `days` |
| GET | `/api/group/winners` | member | Who had the most points in each month that is over, newest first |
| GET | `/api/stats?period=week` | member | How often each chore was done and by whom. `previous` has the total of the period before, up to the same moment, or is `null` with no older logs |
| GET | `/api/stats/chores/:taskId?period=week` | member | One chore: how often each person did it and when last, the names that were picked with how often each person picked them, and the last 10 days |

## Chores

| Method | Route | Who | What it does |
| --- | --- | --- | --- |
| GET | `/api/tasks` | member | The active chores with their options and when each option was logged last, who did each chore last, who did it today and how often, and my own last log of today |
| GET | `/api/tasks/archived` | admin | The archived ones |
| POST | `/api/tasks` | admin | Add one: `name`, `basePoints` (0 to 100), `priority`, `categoryId`, `requiresComment`. With `hasOptions: true` also `options`, and `membersAddOptions` or `withKinds` (the kinds of dinner) |
| PATCH | `/api/tasks/:id` | admin | Change it. Only the fields that are sent change |
| PATCH | `/api/tasks/:id/archive`, `/api/tasks/:id/reactivate` | admin | Archive it, or bring it back |
| DELETE | `/api/tasks/:id` | owner | Delete an archived one for good, with its logs: `confirmName` |
| POST | `/api/tasks/:id/options` | admin, or a member where the list is open, or where there is none and the app has ideas for the chore ([the words](../backend/data/choreIdeas.js)) | Add a `label`. The name of a removed one brings it back. An admin can send `points`. On a dinner, `parentId` is its kind: not sent, the words pick it, and `null` makes a new kind (admin) |
| PATCH | `/api/tasks/:id/options/:optionId` | admin | Change the `label`, the `points` (`null`: follow the kind or the chore) or the kind (`parentId`) |
| DELETE | `/api/tasks/:id/options/:optionId` | admin | Delete it, or archive it if it was logged. The dishes of a kind go to Other, which always stays |
| GET | `/api/categories` | member | The categories |
| POST | `/api/categories` | admin | Add one: `name`, and a `picture` from the library ([the names](../backend/data/categoryPictures.js)) or `null` |
| PATCH | `/api/categories/:id` | admin | Change the `name` or the `picture` |
| DELETE | `/api/categories/:id` | admin | Delete it. Its chores stay, with no category |

## Logs

| Method | Route | Who | What it does |
| --- | --- | --- | --- |
| POST | `/api/tasks/:taskId/complete` | member | Log a chore: `selectedOptionId`, `quantity` (1 to 10), `comment` (at most 500 characters), `completedAt` (a moment with a time zone, at most 30 days back in the days of the household, not sent for now), or `secondsAgo` (a second try: how long ago the first tap was). `sameDay` in the answer is another log of that day, or `null`. With a random `requestId` (8 to 64 letters, digits, - or _), the same log sent again is one log, and the answer is the first one |
| GET | `/api/tasks/:taskId/complete/:requestId` | member | Was my log saved? Your own log of the chore that was sent with this `requestId`, in the same answer. `completion` is `null` when there is none |
| GET | `/api/completions?days=7` | member | The logs typed in during the last days (1 to 366). Without `days`: the newest 30 |
| GET | `/api/completions/page` | member | The logs, page by page. `userId=2`: of one person. `period=month`, or only `from` and `to`: of those days |
| GET | `/api/completions/months` | member | The months that have logs, newest first (`"2026-12"`) |
| GET | `/api/tasks/:taskId/completions` | member | The logs of one chore, page by page, of a period in the same way |
| DELETE | `/api/completions/:id` | member | Remove a log, up to 30 days after it was typed in: your own, or any as admin |

`GET /api/health` is open to anyone: the status, the version, the uptime and whether the database answers.
