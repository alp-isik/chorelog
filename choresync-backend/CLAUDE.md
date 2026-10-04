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
- `middleware/errorHandler.js` formats every error: `AppError`, duplicate values (409), failed validation (400), broken JSON (400), anything else (500, logged). Express 5 forwards errors from async handlers to it, so controllers have no `try/catch`.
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
- **Archive, don't delete.** Tasks and users have `isActive`. Deleting a user row would cascade and wipe their completions.
- **Groups.** Everyone always belongs to exactly one group. Registering creates a one-person group. Joining another group deletes the one-person group left behind, with its tasks, categories and completions. Leaving or being removed gives the user a new one-person group. You can't join the group you are already in.
- **`sync({ alter: true })`** stays for development. Before deploying anywhere real, replace it with migrations.

## Current status (updated 4 Oct 2026)

The model review is finished and the controllers were restructured on 4 Oct (error handler, services for group and completion, task option endpoints). An automated test suite covers every endpoint (102 tests on 4 Oct).

- Still to walk through with Alp, one file at a time, because the code changed faster than the explanations: `models/TaskCompletion.js`, `models/index.js`, `middleware/auth.js`, `app.js` / `server.js`, then each controller and service.

### To do
- **Invite codes, and QR codes made from them.** Today anyone can join any group by sending its id number. Joining should need a code that the group's admin shares.
- "Delete my account": set `User.isActive` to false (it is checked everywhere but nothing sets it yet).
- Friendlier validation messages. They currently read like "Validation min on basePoints failed".

### Parked feature ideas
- Before/after photos on a completion, optional. Belongs on `TaskCompletion`, not `Task`. Needs file upload handling, image storage, size limits and cleanup on delete.
- "Not done in a while" view: tasks sorted by their last completion date. Needs no new field.
