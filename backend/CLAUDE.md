# ChoreSync backend

Chore tracker API for households ("groups"). Members log completed chores and earn points.

## Stack
Node + Express 5, MySQL + Sequelize 6, JWT auth (own implementation, bcryptjs). No frontend yet.

## Commands
- `npm run dev`: start with nodemon (auto-restart)
- `npm start`: start normally
- `npm test`: run the automated tests (Jest + Supertest). Needs MySQL running, not the server. Uses its own `choresync_test` database, which is created if missing and emptied at the start of every run. Never touches `choresync_dev`.
- Manual API testing: `requests/*.http` (REST Client extension). Each file is self-contained; run its SETUP requests first.

## Tests
- `tests/*.test.js`, one file per feature. Each test makes its own users with `newUser()` from `tests/helpers.js`, so tests don't depend on each other or on the order they run in.
- `as(user).post("/api/...")` sends a request as that user. `newMemberOf(admin)` gives a second user who has joined the admin's group.
- `tests/setup/` points the app at the test database and wipes it before each run. It refuses to wipe a database whose name doesn't end in `_test`.
- When behaviour changes, change or add the test in the same commit. Run `npm test` before committing.

## Structure
server.js → app.js → routes/ → middleware/auth.js → controllers/ → (services/) → models/ → MySQL

- `app.js` builds the Express app; `server.js` connects to the database and starts it. They are separate so the tests can load the app without opening a port.
- `config/env.js` loads `.env` and stops the server at startup if a value is missing.
- `models/index.js` defines all relationships and adds the foreign keys (e.g. `groupId` on users).
- `controllers/` read the request and send the response. Simple ones (`auth`, `category`, `task`, `taskOption`) also talk to the models directly.
- `services/` hold the rules and database calls where there are real rules: `services/group.js` and `services/completion.js`. Their controllers only pass values in and send the result back.
- `utils/AppError.js` is an error with an HTTP status. Services throw it (`throw new AppError(400, "...")`) because they have no `res`.
- `middleware/errorHandler.js` formats every error: `AppError`, duplicate values (409), failed validation or a value MySQL refuses (400), broken JSON (400), a body over 100 KB (413), database down (503), anything else (500, logged). An unknown route gets a JSON 404 from `app.js`. Express 5 forwards errors from async handlers to it, so controllers have no `try/catch`.
- `middleware/checkId.js` refuses an id in the URL that is not a whole number from 1 up (`router.param`). `utils/wholeNumber.js` reads whole numbers from a number or a text like "5".
- `utils/token.js` creates the JWT.
- Endpoints: `/api/auth`, `/api/categories`, `/api/tasks` (including `/:id/options` and `/:taskId/complete`), `/api/completions`, `/api/users`. `/api/health` is public and reports status, version, uptime and whether the database answers (503 if not).
- Models are PascalCase (`TaskOption`); tables are lowercase snake_case plural (`task_options`), set via `tableName`.

## Rules
- Every query must be limited to the user's group (`req.user.groupId`).
- `role` and `groupId` are read fresh from the DB in `verifyToken`, never trusted from the token.
- `passwordHash` is excluded from every query by default; only login asks for it, with `User.scope("withPassword")`.
- Unique columns are declared as a named index in the model's `indexes`, never `unique: true` on the column. With `sync({ alter: true })`, `unique: true` adds another copy of the index on every start (MySQL allows 64 per table).
- `.env` holds secrets and is never committed; `.env.example` lists the needed variables.

## Design decisions
Decided on purpose. Don't "fix" these without asking.

- **Points are never stored.** They are calculated live in `services/completion.js`: (basePoints or option points) × priority multiplier (low 1, medium 2, high 3) × quantity. This means changing a task's points or priority also changes the points of its past completions. That is intended: if a chore turns out to deserve more points, the history follows without anyone re-logging.
- **Trust-based.** The app does not police logging: no cooldowns, any task accepts a quantity (`isStackable`, `cooldown` and `frequency` were removed 4 Oct 2026). The only limits are sanity ones: quantity at least 1, points at least 0.
- **Late logging.** A completion can be given a past `completedAt`, never a future one. `createdAt` is when it was typed in, `completedAt` is when the chore happened. A completion can be deleted only on the day it was typed in.
- **Options are for "pick one"** (Push / Pull / Legs). Things that can happen together (Cardio on top) are separate tasks, grouped by a category. Options are shown in the order they were created (by id).
- **An option that has been logged is archived, not deleted** (`TaskOption.isActive`), because its completions need it for their points. The delete route does this by itself: never logged means really deleted, logged means archived. Archived options can't be picked for new logs and can be brought back with `isActive: true`. Task responses include all options with their `isActive` flag; the frontend hides archived ones in the picker. A task with options always keeps at least one active option.
- **Categories** are their own table, one per task, unique name per group (case-insensitive). Deleting a category leaves its tasks uncategorized.
- **Archive, don't delete.** Tasks, task options and users have `isActive`. Deleting a user row would cascade and wipe their completions.
- **Groups.** Everyone always belongs to exactly one group. Registering creates a one-person group. Joining another group deletes the one-person group left behind, with its tasks, categories and completions. Leaving or being removed gives the user a new one-person group. You can't join the group you are already in.
- **`sync({ alter: true })`** stays for development. Before deploying anywhere real, replace it with migrations.

## Current status (updated 4 Oct 2026)

Backend only; the frontend has not been started. Alp wants the backend right first.

On 4 Oct the models were reviewed and simplified, the controllers were restructured (error handler, services for group and completion), task options became editable, and an automated test suite was added. All of it is pushed, and `npm test` passes (102 tests).

The code changed faster than the explanations that day. Alp has not yet been walked through the new files and wants to understand all of it. When Alp asks for that, go one file at a time: `models/TaskCompletion.js`, `models/index.js`, `middleware/auth.js`, `app.js` / `server.js`, `utils/AppError.js` with `middleware/errorHandler.js`, then each controller and service. The test names in `tests/` say what each feature is meant to do.

`choresync_dev` holds only one test group with two users (`alp@test.com` is the admin, password `test1234`) and no tasks. It is throwaway development data.

### To do before starting the frontend
A frontend can't be built without these.
- **List the members of my group.** Nothing returns them, so an admin can't find the id needed to change a role or remove someone.
- **Points totals.** The point of the app is earning points, but there is no endpoint for points per member (per week, month, or all time). Today the only way is to add up `pointsEarned` from every completion.
- **Rename the group.** A group is called "alp's Group" forever.
- **Invite codes, and QR codes made from them.** Today anyone can join any group by sending its id number. Joining should need a code that the group's admin shares.
- **Paging or a date filter on `GET /api/completions`.** It returns every completion the group ever logged.

### To do, smaller
- "Delete my account": set `User.isActive` to false (it is checked everywhere but nothing sets it yet).
- Change password and change email. Register accepts a password of any length; add a minimum.
- `Task.name` and `Group.name` accept a blank string; give them the same rule as `Category.name`.
- `updateTask` and the archived list return a task without its category (and `updateTask` without its options), unlike the other task responses.
- Friendlier validation messages. They currently read like "Validation min on basePoints failed".

### To do before deploying
- Replace `sync({ alter: true })` with migrations.
- Limit `cors()` to the frontend's address; it currently allows every origin.
- Rate limiting, so the API can't be flooded: a general limit on every route, and a much stricter one on login and register to stop password guessing. `express-rate-limit` is the usual package.

### Parked feature ideas
- Before/after photos on a completion, optional. Belongs on `TaskCompletion`, not `Task`. Needs file upload handling, image storage, size limits and cleanup on delete.
- "Not done in a while" view: tasks sorted by their last completion date. Needs no new field.
