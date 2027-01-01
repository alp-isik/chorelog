# The API

A REST API in Express 5 on MySQL. How to start it: [setup.md](setup.md). Why it works this way: [decisions.md](decisions.md). A household is a `group`, a chore a `task`, a name on its list an `option`, a log a `completion`. Rooms and floors have the same words as in the app.

## For every route

- **Login.** Register, login, a password change and the account that keeps a trial set the cookie `chorelog_login`, and a browser sends it back by itself. It lasts 60 days, in a trial until the trial ends. When it is over a day old, the answer of any route that needs a login sets a new one, with `Cache-Control: no-store`: a script that runs for longer takes that one. Every route needs it, except register, a new trial, login, log out, the three for a forgotten password, the name behind an invite code, and health. A script reads it from `Set-Cookie`. "Member" below means anyone in a household, "admin" also the owner. Without a household: 403.
- **Only from our own site.** A POST, PUT, PATCH or DELETE that a browser sends from another site gets 403 (`Sec-Fetch-Site`, or else `Origin`). A script that sends neither is let through.
- **Scope.** Every query is limited to the household of the user.
- **Errors** are JSON: `{ "error": "..." }`, with a text the app can show as it is. 400 for bad input, 401 for no login or one that ended, 403 for no right to do it, 404 for something that is gone, 409 for a duplicate, 410 for an old link, 413 for a body over 100 KB, 429 for too many tries, 503 when the database is down, 500 for the rest.
- **Limits.** In 15 minutes: 10 wrong logins for one email from one address, 50 from one address, 10 wrong invite codes or passwords for one user, 10 wrong invite codes from one address without a login, and 10 tries to make an account from one address, also in a trial and the ones that fail. 10 wrong links for a new password from one address. In an hour: 3 mails to one email, and 10 asked for from one address. In a day: 10 trials from one address. At most 200 trials exist at the same time: over it, 503. Right tries don't count toward the limits on guessing. And 300 requests a minute from one address.
- **Names and notes.** A name (of a person, a household, a chore, a category, or on a list) needs a character that people can see. It is saved without control characters, direction marks and spaces with no width. Letters of every language, emoji and flags stay. A note has at most 500 characters.
- **Sizes.** A household has at most 300 chores that are not archived, 2000 with the archived ones, and 100 categories, a list at most 200 names that are not removed, and all lists together at most 2000 names, with the removed ones and those of archived chores. A home has at most 5 floors and 40 rooms. Over it: 400.
- **Periods.** `period` is `day` (today), `week` (from Monday, the default), `lastWeek` (Monday to Sunday), `month`, `lastMonth` (its first day to its last), `year`, `all`, or `range` with `from` and `to` (`2026-12-01`, both days included, in the years 2000 to 2999). The days are those of the household's time zone.
- **Pages of logs.** 30 at a time, newest first. `next` in the answer is the `after` for the next page (`?after=...`), or `null` on the last one. It is a place, not a number, so a new log in between skips nothing.
- **In a trial**, these answer 403: a new email or password, the delete of the account, a leave, a join that leaves the trial, and a new invite code. It has no invite code, so nobody can join it. `keep-trial` makes it a real household.
- **Safe to send twice.** A new task or log can carry a `requestId`, a random text. Sent again by the same person, it gives back the first one.

## Account

| Method | Route                         | Who        | What it does                                                                                                                                                                                                                                                                                                               |
| ------ | ----------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/auth/register`          | anyone     | Make an account: `username`, `email`, `password` (at least 8 characters)                                                                                                                                                                                                                                                   |
| POST   | `/api/auth/trial`             | anyone     | Open a trial, in the `timeZone` that is sent: a household with invented people, 5 weeks of logs, and a login as its owner. It is deleted after 24 hours                                                                                                                                                                    |
| POST   | `/api/auth/keep-trial`        | in a trial | Make an account and keep the household, as its owner: `username`, `email`, `password`, with the checks of register. The chores and my own logs stay. The invented people go, and every log with no `requestId`. The household gets an invite code, and the login of the trial stops. 403 when it is not a trial (any more) |
| POST   | `/api/auth/login`             | anyone     | Log in with `email` and `password`                                                                                                                                                                                                                                                                                         |
| GET    | `/api/auth/me`                | logged in  | My account, with my household, role and color. `group.pointsHidden`: the app shows no points. The API sends them all the same. `group.trialEndsAt` says when a trial is deleted, and is `null` in a real household                                                                                                         |
| PATCH  | `/api/auth/me`                | logged in  | Change my `username`                                                                                                                                                                                                                                                                                                       |
| PATCH  | `/api/auth/password`          | logged in  | `currentPassword` and `newPassword`. Logs out the other phones                                                                                                                                                                                                                                                             |
| PATCH  | `/api/auth/email`             | logged in  | `email` and `currentPassword`                                                                                                                                                                                                                                                                                              |
| POST   | `/api/auth/forgot-password`   | anyone     | Ask for a mail with a link: `email`. The same 202 for every email, before the API looks for the account. 503 when it has no mail settings                                                                                                                                                                                  |
| POST   | `/api/auth/reset-link`        | anyone     | Does the link still work? Its `token`: 204, or 410                                                                                                                                                                                                                                                                         |
| POST   | `/api/auth/reset-password`    | anyone     | `token` and `newPassword`. Logs out every phone, and logs in this one. 410 for a link that was used, is over 30 minutes old, or has a newer one                                                                                                                                                                            |
| POST   | `/api/auth/logout`            | anyone     | Log out this phone: takes the cookie away, and sets `chorelog_logged_out`, so a renewed one that comes later does not work                                                                                                                                                                                                 |
| POST   | `/api/auth/logout-everywhere` | logged in  | Every login of the account stops working                                                                                                                                                                                                                                                                                   |
| DELETE | `/api/auth/me`                | logged in  | Delete my account: `currentPassword`. The logs stay, under "Deleted member". For the last one in a household, the same as a leave: `deletesHousehold: true`                                                                                                                                                                |

## Household

| Method | Route                               | Who          | What it does                                                                                                                                                                                                                                                                       |
| ------ | ----------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/group`                        | no household | Start one: `name`, `timeZone`. `starterChores: true` adds the common chores, `pets` the ones for `cat`, `dog`, `other`                                                                                                                                                             |
| GET    | `/api/group/invite/:code`           | anyone       | The name of the household behind a code. `isMine`: I am logged in and in it already                                                                                                                                                                                                |
| POST   | `/api/group/join`                   | logged in    | Join with an `inviteCode`. Someone in another household sends `leavesHousehold: true` too: they leave it and join in one step, with the rules of a leave (`deletesHousehold: true` for the last one). When one is refused, nothing changes. Without it: 400. Not from a trial: 403 |
| GET    | `/api/group`                        | member       | The household and its people. Only admins get the code                                                                                                                                                                                                                             |
| PATCH  | `/api/group`                        | admin        | Change the `name`, the `timeZone` or `pointsHidden` (`true` or `false`)                                                                                                                                                                                                            |
| POST   | `/api/group/invite-code`            | admin        | Make a new code. The old one stops working                                                                                                                                                                                                                                         |
| PATCH  | `/api/group/my-color`               | member       | Pick my `color`: `blue`, `green`, `yellow`, `orange`, `pink`, `purple`, `teal` or `brown`. 409 when someone has it                                                                                                                                                                 |
| POST   | `/api/group/leave`                  | member       | Leave. An owner with others hands over first. The last one deletes the household with it, and sends `deletesHousehold: true`: else 409, and nothing changes                                                                                                                        |
| DELETE | `/api/group/members/:id`            | admin        | Remove a member. Only the owner removes an admin. The invite code changes too: `GET /api/group` has the new one                                                                                                                                                                    |
| PATCH  | `/api/group/members/:id/role`       | owner        | `role`: `admin` or `member`                                                                                                                                                                                                                                                        |
| POST   | `/api/group/members/:id/make-owner` | owner        | Hand over the household                                                                                                                                                                                                                                                            |

## Points and stats

| Method | Route                                           | Who    | What it does                                                                                                                                                                                               |
| ------ | ----------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/group/points?period=week`                 | member | The points of each person, highest first                                                                                                                                                                   |
| GET    | `/api/group/members/:id/top-chores?period=week` | member | The 3 chores that gave a person the most points                                                                                                                                                            |
| GET    | `/api/group/streaks`                            | member | For each person: `streak` now, the `longest` ever, and the last 7 `days`                                                                                                                                   |
| GET    | `/api/group/winners`                            | member | Who had the most points in each month that is over, newest first                                                                                                                                           |
| GET    | `/api/stats?period=week`                        | member | How often each chore was done and by whom. `previous` has the total of the period before, up to the same moment (for `lastWeek` and `lastMonth` all of the one before it), or is `null` with no older logs |
| GET    | `/api/stats/chores/:taskId?period=week`         | member | One chore: how often each person did it and when last, the names that were picked with how often each person picked them and when each was logged last (`lastLoggedAt`, of all time), and the last 10 days |

## Days off and the chart

| Method | Path                                          | Who    | What                                                                                                                        |
| ------ | --------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/days-off`                               | member | The days off of everyone who is in the household now, newest first: `daysOff: [{ id, userId, from, to }]`                   |
| POST   | `/api/days-off`                               | member | Mark your own: `from` and `to`, both count. 201 with the entry, or 200 when the same two days are there already             |
| PATCH  | `/api/days-off/:id`                           | member | Change your own: `from`, `to` or both. 404 for those of someone else                                                        |
| DELETE | `/api/days-off/:id`                           | member | Delete your own. 204                                                                                                        |
| GET    | `/api/stats/chart?period=week&day=2026-12-30` | member | How much each person did over time, for `week`, `month`, `year` or `all`. `day` is any day in it, today when it is left out |

- **Days off** go from the year 2000 to a year ahead, at most 366 days in one entry and 200 entries for a person, else 400. A day that is off already: 409. Only the days up to today count in an answer.
- **The streaks** wait in days off, and each of the last 7 `days` says if it was `off`. A log on a day off counts as any other. **The points** have the `daysOff` of each person in the period.
- **The chart** has `buckets: [{ from, to, days }]`: a day (`week`, `month`), a week from Monday, cut at the ends of the year (`year`), or a month from the first log on (`all`). `days` are those up to today, so 0 is still to come. Each of `people` has `times` and `daysOff`, one number for each bucket, and `joinedOn`: the day of the join, or of the first log when that is earlier or the join is not known. Who left is in it when they logged in the period.
- `firstDay` is the day of the first log of the household, today when there is none. `max` is the highest of all `times`. `earlier` and `later` are the `day` for the period before and after, or `null`. `winners: [{ month, userIds }]` has the months that are over, and is empty for a week and when the household hides its points.

## Chores

| Method | Route                                                 | Who                                                                                                                                                | What it does                                                                                                                                                                                                                                                                                                                                         |
| ------ | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/tasks`                                          | member                                                                                                                                             | The active chores with their options and when each option was logged last, who did each chore last and who else did it on that day (`lastLoggedOthers`), who did it last in each room (`lastByRoom`, [rooms](#rooms)), who did it today and how often, my own logs of today (`myLogsToday`) and the ones of the others (`othersToday`), newest first |
| GET    | `/api/tasks/archived`                                 | admin                                                                                                                                              | The archived ones                                                                                                                                                                                                                                                                                                                                    |
| POST   | `/api/tasks`                                          | admin                                                                                                                                              | Add one: `name`, `basePoints` (0 to 100), `priority`, `categoryId`, `requiresComment`. With `hasOptions: true` also `options`, and `membersAddOptions` or `withKinds` (the kinds of dinner). And where it is done: `roomScope`, `roomKind`, `roomId`, `roomPoints` ([rooms](#rooms))                                                                 |
| PATCH  | `/api/tasks/:id`                                      | admin                                                                                                                                              | Change it. Only the fields that are sent change                                                                                                                                                                                                                                                                                                      |
| PATCH  | `/api/tasks/:id/archive`, `/api/tasks/:id/reactivate` | admin                                                                                                                                              | Archive it, or bring it back                                                                                                                                                                                                                                                                                                                         |
| PATCH  | `/api/tasks`                                          | admin                                                                                                                                              | Change several: `{ tasks: [{ id: 12, basePoints: 3 }, { id: 15, categoryId: 4 }] }`, 1 to 300 of them, each with its own fields, as in the change of one. All of them or none. One that is gone already, or that is not in the household, is left out with no error, so a second try is safe. The answer has the `ids` of the ones that are there    |
| PATCH  | `/api/tasks/archive`                                  | admin                                                                                                                                              | Archive several: `{ ids: [12, 15] }`, 1 to 300 of them, in the same way and with the same answer                                                                                                                                                                                                                                                     |
| DELETE | `/api/tasks/:id`                                      | admin                                                                                                                                              | Delete one that nobody ever logged. An archived one goes with its logs: only the owner, with `confirmName`                                                                                                                                                                                                                                           |
| POST   | `/api/tasks/:id/options`                              | admin, or a member where the list is open, or where there is none and the app has ideas for the chore ([the words](../backend/data/choreIdeas.js)) | Add a `label`. The name of a removed one brings it back. An admin can send `points`. On a dinner, `parentId` is its kind: not sent, the words pick it, and `null` makes a new kind (admin)                                                                                                                                                           |
| PATCH  | `/api/tasks/:id/options/:optionId`                    | admin                                                                                                                                              | Change the `label`, the `points` (`null`: follow the kind or the chore) or the kind (`parentId`)                                                                                                                                                                                                                                                     |
| DELETE | `/api/tasks/:id/options/:optionId`                    | admin                                                                                                                                              | Delete it, or archive it if it was logged. The dishes of a kind go to Other, which always stays                                                                                                                                                                                                                                                      |
| GET    | `/api/categories`                                     | member                                                                                                                                             | The categories. In a home with rooms, all but Laundry, Trash, Pets and Shopping are left out when their active chores all stand in a room or the whole home, or when they have none and are named after a kind of room in this home                                                                                                                  |
| POST   | `/api/categories`                                     | admin                                                                                                                                              | Add one: `name`, and a `picture` from the library ([the names](../backend/data/categoryPictures.js)) or `null`                                                                                                                                                                                                                                       |
| PATCH  | `/api/categories/:id`                                 | admin                                                                                                                                              | Change the `name` or the `picture`                                                                                                                                                                                                                                                                                                                   |
| DELETE | `/api/categories/:id`                                 | admin                                                                                                                                              | Delete it. Its chores stay, with no category                                                                                                                                                                                                                                                                                                         |

## Rooms

| Method | Route                              | Who    | What it does                                                                                                                                            |
| ------ | ---------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/rooms`                       | member | The floors and rooms, in order. `floors` is empty in a home with one floor                                                                              |
| PUT    | `/api/rooms`                       | admin  | Save the whole set at once: `rooms: [{ id?, name, kind, picture? }]`, or with floors `floors: [{ id?, name, rooms }]`. Answers as the GET               |
| GET    | `/api/rooms/stats`                 | member | The last log of each room, or `null`, with the floors that have rooms. `hasOlderLogs`: a chore that is done in rooms was logged before the home had any |
| GET    | `/api/rooms/:id/stats?period=week` | member | One room, also a removed one: how often each chore was done there and by whom, and the last 10 days                                                     |

- **A kind** is `kitchen`, `living-room`, `bedroom`, `bathroom`, `hallway`, `office`, `kids-room`, `laundry-room`, `balcony`, `basement`, or `null` for a room of their own. `inWholeHome` is false for a balcony, a basement, and a room whose name ends with garden, yard, backyard, porch, terrace, patio, deck, veranda, garage, shed, barn, greenhouse, storage, storage room or cellar, also with a number after it. A chore of the kind `bedroom` is also done in a `kids-room`.
- **A save** deletes a room that is left out. When it has logs or a picked picture, it only goes from the lists, and its name on the same floor brings it back. A floor that is left out stays in the same way while such a room is on it, and comes back by its name. When no room is left, one stays that way also without logs. A room or floor without an `id` is the one with that name, if there is one, so the same save sent twice changes nothing. Two rooms on one floor, or two floors, can't have the same name. One floor sent in `floors` is a home without floors. An `id` that is gone: 409, as another admin changed the rooms.
- **`picture`** of a room is a name from [the library](../backend/data/categoryPictures.js), as on a category, or `null` for the one that the app finds by the name. Not sent: it stays as it is. A name that is not there: 400.
- **`before`** in a save is the answer of the GET that the person changed (`{ floors, rooms }`). When someone else added, renamed, moved or removed a room or a floor, or picked another picture, since then, and the save would undo it: 409, and nothing changes. The same save sent twice still works. Without `before`, the last save wins.
- **The first save** in a household also sets where its chores are done, on those with `roomScope` `none`. A common chore that still has its name and has no list gets its place, but one for a kind of room, such as "Fold the laundry" for a laundry room, stays in a category that people made. Every other chore of a category with the name of a kind of room, such as Kitchen, gets that kind, also with a list. Not one that has other points for a room: its next log would give those.
- **A room of their own with the name of a category** (any capitals), such as Garden: a save that adds it, brings it back or gives a room that name moves the chores that stand in that category to the room (`roomScope` `room`), also the archived ones. Not one that has a place in this home, and not one that has other points for a room. When two rooms have the name, nothing moves. A later save leaves the chores alone.
- **A chore** has a `roomScope`: `none`, `home` (the whole home), `kind` (the rooms of its `roomKind`) or `room` (its `roomId`, an active room of this home, else 400). When that room is removed, the chore acts like `none`, and `roomId` is `null` when the room is deleted, not only hidden for its logs or its picture. An admin can still change the rest of it, or pick another place. A chore stands in its place when the home has a room for it, else in its category. `roomPoints` is what it gives for one room, `null` for the same as `basePoints`.
- **The rooms of a new log** are its `roomIds`. Not sent, or empty: all rooms with `inWholeHome` for `home`, the only room of its kind for `kind`, and its own room for `room`. With more of that kind: 409, "Which bathroom? Pick one.". 409 also for a chore that is not done in a room, a room where the chore is not done, and one that is gone: the home can have changed since the tap. A home without rooms logs as if there were none.
- **Every log** in an answer has its `rooms`, as they were when it was made: `[{ id, name, floorName }]`. `basePoints` is what one room gave, or the chore when there are no rooms, before the priority. `pointsEarned` is `basePoints` × priority × amount × rooms. The short logs in `GET /api/tasks` (`myLogsToday`, `othersToday`) and `GET /api/completions?days=` have only the `rooms` and `isWholeHome` of these.
- **`sharesName`** of a chore: another chore of the household has the same name, so the app says the place too. It is on the chore of a log and in the lists of chores. The numbers (`/api/stats`, `/api/rooms/:id/stats`, `top-chores`) also have `roomScope`, `roomKind`, `roomId` and `category` for it. In `GET /api/tasks` the archived ones do not count, and in the numbers of a room only the chores in that answer.
- **`isWholeHome`** is saved with the log: true when its rooms were exactly all those with `inWholeHome` at that moment, and more than one.
- **`lastByRoom`** of a chore in `GET /api/tasks`: its newest log in each room where it is done now, in the order of the rooms, `[{ roomId, completedAt, userId, username, others }]`. `others` is who else did it there on the same day of the household, the last one first: `[{ userId, username }]`. A room where it was never logged is not in it.

`GET /api/rooms`:

```json
{
  "floors": [
    { "id": 1, "name": "Downstairs" },
    { "id": 2, "name": "Upstairs" }
  ],
  "rooms": [
    {
      "id": 4,
      "name": "Kitchen",
      "kind": "kitchen",
      "picture": null,
      "floorId": 1,
      "inWholeHome": true
    },
    {
      "id": 5,
      "name": "Balcony",
      "kind": "balcony",
      "picture": "plants",
      "floorId": 2,
      "inWholeHome": false
    }
  ]
}
```

`GET /api/rooms/stats`:

```json
{
  "floors": [{ "id": 1, "name": "Downstairs" }],
  "hasOlderLogs": false,
  "rooms": [
    {
      "id": 4,
      "name": "Kitchen",
      "floorId": 1,
      "last": {
        "taskName": "Vacuum",
        "completedAt": "2026-12-29T10:20:00.000Z",
        "userId": 1,
        "username": "Nora"
      }
    },
    { "id": 5, "name": "Balcony", "floorId": 2, "last": null }
  ]
}
```

`GET /api/rooms/4/stats?period=week`. `times` adds up the amounts. `lastLoggedAt` is of all time. `people` of the room is everyone in the household, then those who logged here and left. `days` is always the last 10, today last:

```json
{
  "room": {
    "id": 4,
    "name": "Kitchen",
    "kind": "kitchen",
    "picture": null,
    "inWholeHome": true,
    "floorName": "Downstairs",
    "isActive": true
  },
  "period": "week",
  "since": "2026-12-27T23:00:00.000Z",
  "until": null,
  "timeZone": "Europe/Oslo",
  "times": 3,
  "people": [
    {
      "id": 1,
      "username": "Nora",
      "isMember": true,
      "color": "blue",
      "lastLoggedAt": "2026-12-29T10:20:00.000Z",
      "times": 3
    }
  ],
  "tasks": [
    {
      "id": 9,
      "name": "Vacuum",
      "times": 3,
      "lastLoggedAt": "2026-12-29T10:20:00.000Z",
      "people": [{ "id": 1, "times": 3 }]
    }
  ],
  "days": [{ "day": "2026-12-29", "people": [{ "id": 1, "times": 3 }] }]
}
```

## Logs

| Method | Route                                    | Who    | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------ | ---------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/tasks/:taskId/complete`            | member | Log a chore: `selectedOptionId`, `quantity` (1 to 10), `comment` (at most 500 characters), `roomIds` ([rooms](#rooms)), `completedAt` (a moment with a time zone, at most 30 days back in the days of the household, not sent for now), or `secondsAgo` (a second try: how long ago the first tap was). `sameDay` in the answer is `null`, or says that the chore has another log of that day: `people`, the others who did it, `[{ id, username }]`, the last one first (empty: only you), `completedAt`, the last log by one of them, or else by you, and `myLastAt`, your own last log before in all rooms of this one, or `null`. With a random `requestId` (8 to 64 letters, digits, - or _), the same log sent again is one log, and the answer is the first one |
| GET    | `/api/tasks/:taskId/complete/:requestId` | member | Was my log saved? Your own log of the chore that was sent with this `requestId`, in the same answer. `completion` is `null` when there is none                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| GET    | `/api/completions?days=7`                | member | The logs typed in during the last days (1 to 31), each with only `id`, `quantity`, `completedAt`, `isWholeHome`, `task` (`id`, `name`), `user` (`id`) and `rooms`. `days` is needed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| GET    | `/api/completions/page`                  | member | The logs, page by page. `userId=2`: of one person. `period=month`, or only `from` and `to`: of those days                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| GET    | `/api/tasks/:taskId/completions`         | member | The logs of one chore, page by page, of a period in the same way                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| PATCH  | `/api/completions/:id`                   | member | Change your own log, never the one of somebody else, also not as admin. `{ day: "2026-12-29" }`, with no other field, moves it to that day, up to 30 days after it was typed in: at most 30 days back and not in the future, in the days of the household. The API picks the time: noon, or on the day that it was typed in the time of that, or for today the time of now. Its own day changes nothing. Without `day`, for one day after it was typed in: `selectedOptionId`, `quantity`, `comment`, `completedAt`, with the rules of a new log. What is not sent stays. `null` takes the pick or the note off, and means now for `completedAt`. The answer is the one of a new log                                                                                   |
| DELETE | `/api/completions/:id`                   | member | Remove a log, up to 30 days after it was typed in: your own, or any as admin                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| POST   | `/api/completions/remove`                | member | Remove several logs: `{ ids: [12, 15] }`, 1 to 200 of them, with the rules of the remove of one. All of them or none. One that is gone already, or that is not in the household, is left out with no error, so a second try is safe                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

A person can have at most 200 logs on one day of the household. A new log or a move over that gives 400.

`GET /api/health` is open to anyone: the status, the version, the uptime and whether the database answers.
