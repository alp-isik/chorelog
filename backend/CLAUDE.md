# ChoreSync backend

Chore tracker API for households (called "group" in the code). Members log completed chores and earn points.

## Stack
Node + Express 5, MySQL + Sequelize 6, JWT auth (own implementation, bcryptjs), Luxon for time zones. The frontend will be in `../frontend/`.

## Commands
- `npm run dev`: start with nodemon (auto-restart)
- `npm start`: start normally
- `npm test`: run the automated tests (Jest + Supertest). Needs MySQL running, not the server. Uses its own `choresync_test` database, which is created if missing and emptied at the start of every run. Never touches `choresync_dev`.
- Manual API testing: `requests/*.http` (REST Client extension). Each file is self-contained; run its SETUP requests first.

## Tests
- `tests/*.test.js`, one file per feature. Each test makes its own users with the helpers in `tests/helpers.js`, so tests don't depend on each other or on the order they run in: `newAccount()` is in no household, `newUser()` owns a new household (time zone Europe/Oslo), `newMemberOf(owner)` has joined the owner's household with its invite code. `createTask` and `complete` make a task and log it.
- `as(user).post("/api/...")` sends a request as that user.
- `tests/setup/` points the app at the test database and wipes it before each run. It refuses to wipe a database whose name doesn't end in `_test`.
- When behaviour changes, change or add the test in the same commit. Run `npm test` before committing.

## Structure
server.js → app.js → routes/ → middleware/auth.js → controllers/ → (services/) → models/ → MySQL

- `app.js` builds the Express app; `server.js` connects to the database and starts it. They are separate so the tests can load the app without opening a port.
- `config/env.js` loads `.env` and stops the server at startup if a value is missing. `config/mysqlAuth.js` lets mysql2 log in to MySQL 8 without TLS, for a database on localhost only.
- `models/index.js` defines all relationships and adds the foreign keys (e.g. `groupId` on users).
- `controllers/` read the request and send the response. Simple ones (`auth`, `category`, `task`, `taskOption`) also talk to the models directly.
- `services/` hold the rules and database calls where there are real rules: `services/group.js` and `services/completion.js`. Their controllers only pass values in and send the result back.
- `utils/AppError.js` is an error with an HTTP status. Services throw it (`throw new AppError(400, "...")`) because they have no `res`.
- `middleware/errorHandler.js` formats every error: `AppError`, duplicate values (409), failed validation or a value MySQL refuses (400), broken JSON (400), a body over 100 KB (413), database down (503), anything else (500, logged). An unknown route gets a JSON 404 from `app.js`. Express 5 forwards errors from async handlers to it, so controllers have no `try/catch`.
- `middleware/checkId.js` refuses an id in the URL that is not a whole number from 1 up (`router.param`). `utils/wholeNumber.js` reads whole numbers from a number or a text like "5".
- `utils/token.js` creates the JWT. It holds only the user id.
- Endpoints: `/api/auth`, `/api/categories`, `/api/tasks` (including `/:id/options` and `/:taskId/complete`), `/api/completions`, `/api/group` (the household, its members, roles and points). `/api/health` is public and reports status, version, uptime and whether the database answers (503 if not).
- Models are PascalCase (`TaskOption`); tables are lowercase snake_case plural (`task_options`), set via `tableName`.

## Rules
- Every query must be limited to the user's group (`req.user.groupId`).
- `role` and `groupId` are read fresh from the DB in `verifyToken`. The token holds only the user id.
- Routes check access with the middleware in `middleware/auth.js`: `requireGroup` (403 "Create or join a household first."), `requireAdmin` (owner or admin), `requireOwner`.
- Every change to who is in a household, or to a role, runs in a transaction that first locks the household row by its id (`lockGroup` in `services/group.js`), then reads the acting user again under the lock. Lock by id only: locking through the invite code index deadlocked with a leave.
- `passwordHash` is excluded from every query by default; only login asks for it, with `User.scope("withPassword")`.
- Unique columns are declared as a named index in the model's `indexes`, never `unique: true` on the column. With `sync({ alter: true })`, `unique: true` adds another copy of the index on every start (MySQL allows 64 per table).
- `.env` holds secrets and is never committed; `.env.example` lists the needed variables.

## Design decisions
Decided on purpose. Don't "fix" these without asking.

- **Points are never stored.** They are calculated live in `services/completion.js`: (basePoints or option points) × priority multiplier (low 1, medium 2, high 3) × quantity. This means changing a task's points or priority also changes the points of its past completions. That is intended: if a chore turns out to deserve more points, the history follows without anyone re-logging.
- **Trust-based.** The app does not police logging: no cooldowns, any task accepts a quantity (`isStackable`, `cooldown` and `frequency` were removed 4 Oct 2026). The only limits are sanity ones: quantity at least 1, points at least 0.
- **Late logging.** A completion can be given a past `completedAt`, never a future one. `createdAt` is when it was typed in, `completedAt` is when the chore happened. `completedAt` must be an exact time with a time zone (`2026-09-29T18:30:00Z`): a date alone is refused, because the server can't know which day it is for the user. The frontend sends it. A completion can be deleted for 24 hours after it was typed in, by the person who logged it or an admin.
- **Time zones.** Every moment is stored in UTC. Each household has a `timeZone` (IANA name, like `Europe/Oslo`, default `UTC`). "This week" (from Monday) and "this month" for the points start in that zone, so everyone in the household sees the same totals, also when one of them travels.
- **Options are for "pick one"** (Push / Pull / Legs). Things that can happen together (Cardio on top) are separate tasks, grouped by a category. Options are shown in the order they were created (by id).
- **An option that has been logged is archived, not deleted** (`TaskOption.isActive`), because its completions need it for their points. The delete route does this by itself: never logged means really deleted, logged means archived. Archived options can't be picked for new logs and can be brought back with `isActive: true`. Task responses include all options with their `isActive` flag; the frontend hides archived ones in the picker. A task with options always keeps at least one active option.
- **Categories** are their own table, one per task, unique name per group (case-insensitive). Deleting a category leaves its tasks uncategorized.
- **Archive, don't delete.** Tasks, task options and users have `isActive`. Deleting a user row would cascade and wipe their completions. Deleting a task for good (archived first, name typed to confirm) is owner only, because it deletes its history.
- **Households.** Each person has their own account. A new account is in no household (`groupId` and `role` are null). It creates one (and owns it) or joins one with its invite code. One household at a time: leave first to join another.
- **Roles: owner, admin, member.** A household has exactly one owner, who can't be removed or demoted. Only the owner makes or unmakes admins and hands over ownership (`make-owner`; the old owner becomes an admin). Admins manage tasks, categories and members, and can remove members but not admins. So two admins can never demote or remove each other, and a household never ends up without an owner. Built for a parent with a kid as much as for flatmates: a member can't change points or remove anyone.
- **Invite codes.** 8 letters and digits, without 0/O and 1/I. Only admins see the code. An admin can make a new one, and the old one stops working at once.
- **Leaving.** The owner must hand over first, unless they are the last one. The last one out closes the household: the invite code becomes null. Households are never deleted, so their history stays. Someone who leaves keeps their completions in the old household, but is not on its points list.
- **`sync({ alter: true })`** stays for development. Before deploying anywhere real, replace it with migrations.

## Status and to-do

Open work and the next steps are in [PLAN.md](../PLAN.md). What was done, and when, is in the [devlog](../devlog/README.md).

When Alp asks to be walked through the code, go one file at a time, in the order the plan gives. The test names in `tests/` say what each feature is meant to do.

`choresync_dev` holds only one test group with two users (`alp@test.com`, password `test1234`) and no tasks. It is throwaway development data from before households: its group has no owner and no invite code. To start clean, register a new account and create a household.
