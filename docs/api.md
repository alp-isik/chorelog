# The API

A REST API in Express 5 on MySQL. First its rules, then every endpoint. How to start it: [setup.md](setup.md).

## Rules

- **Accounts and households.** Register, log in and get a JWT. Change your name, email or password (at least 8 characters). A password change logs out your other phones, and "Log out everywhere" logs out all of them. Delete your account with your password: you can no longer log in, your email and your name are removed (so you can register again with the email), and your logs stay in the household. Then create a household, or join one with its invite code. One household at a time.
- **Roles.** A household has one owner, admins and members. Admins manage tasks, categories and members. Only the owner makes admins, and nobody can remove the owner, so a kid who is a member can't take over. The role and the household are read from the database on each request, never trusted from the token.
- **Limits on guessing.** In 15 minutes: 10 wrong logins for one email from one address, 50 from one address, and 10 wrong invite codes or current passwords for one user. Without a login, 10 wrong invite codes from one address. Then the next try must wait (429). Right tries don't count. A login with an unknown email takes as long as one with a wrong password, so the time does not tell which emails have an account. Also limits on new accounts and on all requests, and security headers from `helmet`.
- **Invite codes.** Only admins see the code, and a new code stops the old one at once. A working code gives the name of its household without a login, and nothing else, so the page of an invite link can say "Join Kim and Robin".
- **Household scope.** Every query is limited to the user's own household, so one household never sees another's data.
- **Safe to send twice.** A new log or task can carry a random `requestId`. The same id from the same person gives back the first one, also when both requests come at the same moment.
- **Safe at the same moment.** Joins, leaves, removals, role changes and color picks on one household run one after the other. So a household never ends up without an owner, and two people never get the same color.
- **One color per person.** Everyone in a household has one of 8 colors: the first free one, until they pick another. A color that someone else has is refused (409). A leave makes it free again. With more than 8 people, a new person gets the one that the fewest people have.
- **Tasks and categories.** Tasks have base points (0 to 100) and a priority (low, medium or high), and can sit in a category. A task can have options for "pick one" chores, like Push, Pull or Legs, each with its own name. A log must pick one, but not where members may add options: a log without a pick gets the task's points. There, an option can follow the points of the task (`followsPoints`) or have its own (0 to 100): `points` in an answer is always what it is worth now.
- **Kinds of dinner.** The options of a dinner have two levels: a kind (`parentId` null, like Pasta) and the dishes under it (`parentId` is the kind). A kind is an option like every other, so "just pasta" is a normal log. The kinds and the words that place a dish are in `backend/data/dinnerKinds.js`. `kindKey` stays the same after a rename.
- **Completions.** A member logs a chore with a quantity (1 to 10), and can log it late with a past time (never a future one). A completion can be removed for 30 days after it was typed in.
- **Starter chores.** A new household can start with 22 common chores in 5 categories, and with Feed and Walk in a category Pets. A script loads a ready-made list into a household that exists.
- **Stats in SQL.** MySQL adds up how often each chore was done, and on the page of a chore per person and option (GROUP BY), so a year of logs never goes to the phone. The period before has the same length: today so far is compared with yesterday up to the same time, and this week so far with last week up to the same day and time. With no log before the period, there is nothing to compare.
- **Logs page by page.** 30 logs at a time, newest first. The next page starts after the last log you have, not at a number, so a new log or an undo in between never skips or repeats one.
- **Points totals.** Points per member for all time, this month, this week, today or a range of days. Today starts at midnight and the week on Monday, in the household's time zone, so everyone sees the same scoreboard, also when one of them travels.
- **Streaks and winners.** The days in a row of each person, and who won each past month, come from the logs on each read. MySQL groups the logs by the day of the household (it gets the clock changes of the time zone as numbers), so years of logs never leave the database. A new household starts from zero.
- **Live points.** Points are never stored. They are calculated on each read: points x priority (1, 2 or 3) x quantity. If an admin changes a task's points, the history follows.
- **Archive, don't delete.** Tasks, options and users are archived so that old completions keep their points. A task can be deleted for good only after it is archived, and only by the owner, who types its name to confirm.
- **Health check.** `GET /api/health` reports the status, the version, the uptime and whether the database answers (503 if it does not).
- **Clear errors.** Every error comes back as JSON with the right status code: 400 for bad input, broken JSON or an id that is not a whole number, 404 for an unknown route, 409 for duplicates, 413 for a body over 100 KB, 503 when the database is down, 500 for the rest.

## Endpoints

All routes start with `/api`. All of them except register, login, the name behind an invite code and health need the header `Authorization: Bearer <token>`. A route for a member, an admin or the owner also needs a household (403 without one).

| Method | Route | Who | What it does |
| --- | --- | --- | --- |
| POST | `/auth/register` | anyone | Make an account (in no household yet) |
| POST | `/auth/login` | anyone | Log in and get a token |
| GET | `/auth/me` | logged in | Show my account, with my `color` (`null` until my first household) |
| PATCH | `/auth/me` | logged in | Change my username |
| PATCH | `/auth/password` | logged in | Change my password: `currentPassword` and `newPassword` (at least 8 characters). Logs out the other phones and returns a new `token` |
| POST | `/auth/logout-everywhere` | logged in | Log out every phone, this one too: every token of the account stops working (204) |
| PATCH | `/auth/email` | logged in | Change my email: `email` and `currentPassword` |
| DELETE | `/auth/me` | logged in | Delete my account: `currentPassword`. Leaves the household first (an owner with others must hand it over). The logs stay, with their points, under the name "Deleted member" |
| POST | `/group` | no household | Create a household and own it. `starterChores: true` adds the common chores, `petChores: true` the ones for a pet |
| GET | `/group/invite/:code` | anyone | The name of the household behind an invite code, for someone with no account yet |
| POST | `/group/join` | no household | Join a household with its invite code |
| GET | `/group` | member | Show the household and its members, with the role and the color of each (the code only for admins) |
| PATCH | `/group` | admin | Rename the household or change its time zone |
| GET | `/group/points?period=week` | member | Points, role and color per member, highest first. `period` is `week` (default), `day` (today), `month`, `year`, `all`, or `range` with `from` and `to` (`2026-12-01`, both days included, in the household's time zone, in the years 2000 to 2999) |
| GET | `/group/streaks` | member | The streak of each member: `streak` (the days in a row with a log now; today does not break it until it is over), `longest` (the most ever) and `days`, the last 7 days, today last (`day` and `logged`). A day is a day in the household's time zone |
| GET | `/group/winners` | member | Who had the most points in each month that is over, newest first: `month` (`2026-11`), `points`, and `winners` with more than one person after a tie. A month in which nobody got points is left out. Someone who left has `isMember: false` and `color: null` |
| GET | `/group/members/:id/top-chores?period=week` | member | The 3 chores that gave a member the most points in a period (the same periods as the points): `name`, `times` and `points`. 404 for someone who is not in the household |
| PATCH | `/group/my-color` | member | Pick my color: `color` is `blue`, `green`, `yellow`, `orange`, `pink`, `purple`, `teal` or `brown`. 409 when someone else in the household has it |
| POST | `/group/leave` | member | Leave the household (an owner with others must hand it over first) |
| POST | `/group/invite-code` | admin | Make a new invite code |
| DELETE | `/group/members/:id` | admin | Remove a member (only the owner removes an admin) |
| PATCH | `/group/members/:id/role` | owner | Make a member an admin, or the other way |
| POST | `/group/members/:id/make-owner` | owner | Hand the household to another member |
| GET | `/categories` | member | List the categories |
| POST | `/categories` | admin | Add a category. `picture` (optional) is the name of a picture in the library, like `dog` (`backend/data/categoryPictures.js`), or `null`: then the app picks one by the name |
| PATCH | `/categories/:id` | admin | Change the name or the picture of a category. Only the fields that are sent change |
| DELETE | `/categories/:id` | admin | Delete a category. Its tasks stay, with no category |
| GET | `/tasks` | member | List the active tasks with their options, when each task was last logged and by whom, and how often it was done today (`timesToday`, a quantity of 3 counts as 3, in the household's time zone). `myLogToday` is your own last log of today, or `null`: `id`, `completedAt`, `quantity` and the picked `option` (`label`), for the Undo in the log sheet. Each option has `timesLately`: how often it was picked in the last 90 days |
| GET | `/tasks/archived` | admin | List the archived tasks |
| POST | `/tasks` | admin | Add a task. `withKinds: true` gives a task where members add options the kinds of dinner, with its options under them. `requestId` (optional) is a random text for this new task: sent again, it gives back the first one |
| PATCH | `/tasks/:id` | admin | Change a task. Only the fields that are sent change |
| PATCH | `/tasks/:id/archive` | admin | Archive a task |
| PATCH | `/tasks/:id/reactivate` | admin | Bring an archived task back |
| DELETE | `/tasks/:id` | owner | Delete an archived task for good |
| POST | `/tasks/:id/options` | admin, or member if the task allows it or has no options | Add an option to a task. A member sends no points: it follows the task's. The first one gives a task without options a list that everyone may add to. The name of a removed option brings it back. On a dinner, `parentId` is the kind it goes under, not sent lets its words pick the kind, and `null` makes a new kind (admin) |
| PATCH | `/tasks/:id/options/:optionId` | admin | Change an option: its label, its points (`null`: follow its kind or the task), or its kind (`parentId`) |
| DELETE | `/tasks/:id/options/:optionId` | admin | Delete an option, or archive it if it was logged. Without its only option, a task has no list any more. The dishes of a kind go to Other first, and Other can't be deleted |
| POST | `/tasks/:taskId/complete` | member | Log a chore. `selectedOptionId` is needed on a task with options, unless members may add options to it. `requestId` works as on a new task. `sameDay` in the answer is another log of the chore on that day (who and when), or `null` |
| GET | `/tasks/:taskId/completions` | member | The logs of one task, 30 at a time, newest first. `next` in the answer is the `after` for the next page (`?after=...`), or `null` on the last one |
| GET | `/completions?days=7` | member | List the logs of the group. With `days`, only those typed in during the last that many days |
| GET | `/completions/page` | member | The logs of the group, paged like those of one task. `userId=2` gives one person's logs |
| GET | `/stats?period=week` | member | How often each chore was done, most first (a log with a quantity of 3 counts as 3), with `people`: how often each person did it (`id` and `times`), also one who left. `previous` has the total of the period before (`times`; as long, up to the same moment), or is `null` when the household has no log before the period. `period` is `week` (default), `day` (today), `month`, `year`, `all` (no period before), or `range` with `from` and `to` like the points |
| GET | `/stats/chores/:taskId?period=week` | member | One chore, archived ones too: how often each person did it and when last, the options with their counts (a kind counts its dishes too, and lists them in `names`), and who did it on each of the last 10 days. A member has their `color`, someone who left has `null` |
| DELETE | `/completions/:id` | member | Remove a log within 30 days after it was typed in (your own, or any as admin) |
| GET | `/health` | anyone | Check the API and the database |
