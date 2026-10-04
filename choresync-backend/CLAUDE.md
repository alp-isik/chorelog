# ChoreSync backend

Chore tracker API for households ("groups"). Members log completed chores and earn points.

## Stack
Node + Express 5, MySQL + Sequelize 6, JWT auth (own implementation, bcryptjs). No frontend yet.

## Commands
- `npm run dev`: start with nodemon (auto-restart)
- `npm start`: start normally
- Manual API testing: `requests/*.http` (REST Client extension). Each file is self-contained; run its SETUP requests first.
- No automated tests yet.

## Structure
server.js → routes/ → middleware/auth.js → controllers/ → models/ → MySQL
- `models/index.js` defines all relationships and adds the foreign keys (e.g. `groupId` on users).
- Models are PascalCase (`TaskOption`); tables are lowercase snake_case plural (`task_options`), set via `tableName`.

## Rules
- Points are never stored. They're calculated live in `controllers/completion.js`:
  (basePoints or option points) × priority multiplier (low 1, medium 2, high 3) × quantity.
- Every query must be limited to the user's group (`req.user.groupId`).
- `role` and `groupId` are read fresh from the DB in `verifyToken`, never trusted from the token.
- `.env` holds secrets and is never committed; `.env.example` lists the needed variables.

## Current status (updated 1 Oct 2026)

A full review of the codebase is in progress, one file at a time: explain the file first, then fix what needs fixing.

Review order: config/database.js → models/ → middleware/auth.js → server.js → controllers/ → routes/

- Done: `config/database.js`, `models/Group.js`, `models/User.js`
- **Next: `models/Task.js`**, then `TaskOption.js`, `TaskCompletion.js`, `index.js`
- After the review: add automated tests (Jest + Supertest, separate test database).

### Open issues (fix when the review reaches the file)
- models: no minimum on `basePoints`, `cooldown`, option `points` (min 0) or `quantity` (min 1). A negative quantity gives negative points.
- models: points are calculated live, so editing a task's points or priority changes the points of past completions. Needs a decision.
- `User.isActive` is checked but never set to false. Planned: "deactivate / delete my account" in `controllers/auth.js`.
- `server.js`: `sequelize.sync({ alter: true })` on every start can pile up duplicate unique indexes in MySQL.
- `controllers/group.js`: `leaveGroup` and `removeFromGroup` call `createSoloGroup` without a transaction.
- `controllers/group.js`: `joinGroup` allows joining your own group (demotes the only admin), leaves the old solo group empty, and accepts any group id (needs invite codes eventually).
- `removeFromGroup` + `updateRole`: no NaN check on `parseInt(req.params.id)`.
- Error messages: duplicate email returns a generic "Validation error"; `task.js` and `completion.js` return raw 500s instead of using `handleAuthError`.
- Small: `User.passwordHash` should be hidden by default (`defaultScope`); clear error when `.env` values are missing.

### Parked feature ideas (after the review and tests)
- Before/after photos on a completion, optional. Belongs on `TaskCompletion`, not `Task`. Needs file upload handling, image storage, size limits and cleanup on delete.
- "Overdue" logic using `Task.frequency` (stored today, but nothing reads it).
