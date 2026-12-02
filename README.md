# ChoreSync

A REST API for a household chore tracker. People in a household (a "group") log the chores they do and earn points for them. The admin of the group sets up the chores and how much each one is worth.

**Status:** the backend works and has 127 automated tests. The React frontend is next.

## Features

- **Accounts and groups.** Register, log in and get a JWT. Each user belongs to exactly one group. A new user starts in a one-person group and can join another one.
- **Roles.** A group has admins and members. Only admins can manage tasks, categories and members. The role and the group are read from the database on each request, never trusted from the token.
- **Group scope.** Every query is limited to the user's own group, so one household never sees another's data.
- **Tasks and categories.** Tasks have base points and a priority (low, medium or high), and can sit in a category. A task can have options for "pick one" chores, like Push, Pull or Legs, each with its own points.
- **Completions.** A member logs a chore with a quantity, and can log it late with a past date (never a future one). A completion can be deleted only on the day it was logged.
- **Live points.** Points are never stored. They are calculated on each read: points x priority (1, 2 or 3) x quantity. If an admin changes a task's points, the history follows.
- **Archive, don't delete.** Tasks, options and users are archived so that old completions keep their points. A task can be deleted for good only after it is archived, and only when the admin types its name to confirm.
- **Health check.** `GET /api/health` reports the status, the version, the uptime and whether the database answers (503 if it does not).
- **Clear errors.** Every error comes back as JSON with the right status code: 400 for bad input, broken JSON or an id that is not a whole number, 404 for an unknown route, 409 for duplicates, 413 for a body over 100 KB, 503 when the database is down, 500 for the rest.

## Tech stack

Node.js, Express 5, MySQL with Sequelize 6, JWT and bcryptjs, Jest and Supertest.

## Run it

You need Node.js and a running MySQL server.

1. Install the packages:

   ```
   cd backend
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in the values:

   | Variable | What it is |
   | --- | --- |
   | `PORT` | The port of the API. Default `3000`. |
   | `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | The MySQL connection. Create the database `DB_NAME` first. |
   | `JWT_SECRET` | A long random string that signs the tokens. |
   | `JWT_EXPIRES_IN` | How long a token stays valid, for example `7d`. |

   The server stops at the start with a clear message if a value is missing.

3. Start the API:

   ```
   npm run dev     # restarts on each change (nodemon)
   npm start       # plain start
   ```

   The tables are made on the first start.

4. Run the tests:

   ```
   npm test
   ```

   The tests need MySQL, but not the running server. They use their own database, `choresync_test`. It is made if it is missing and emptied at the start of each run.

To try the API by hand, open the files in `backend/requests/` with the REST Client extension for VS Code.

## API

All routes start with `/api`. All of them except register, login and health need the header `Authorization: Bearer <token>`.

| Method | Route | Who | What it does |
| --- | --- | --- | --- |
| POST | `/auth/register` | anyone | Make an account and a one-person group |
| POST | `/auth/login` | anyone | Log in and get a token |
| GET | `/auth/me` | member | Show my account |
| PATCH | `/auth/me` | member | Change my username |
| PATCH | `/auth/me/join-group` | member | Join another group |
| PATCH | `/auth/me/leave-group` | member | Leave the group and get a new one-person group |
| PATCH | `/users/:id/role` | admin | Make a member an admin, or the other way |
| PATCH | `/users/:id/remove-from-group` | admin | Remove a member from the group |
| GET | `/categories` | member | List the categories |
| POST | `/categories` | admin | Add a category |
| PATCH | `/categories/:id` | admin | Rename a category |
| DELETE | `/categories/:id` | admin | Delete a category. Its tasks stay, with no category |
| GET | `/tasks` | member | List the active tasks with their options |
| GET | `/tasks/archived` | admin | List the archived tasks |
| POST | `/tasks` | admin | Add a task |
| PATCH | `/tasks/:id` | admin | Change a task |
| PATCH | `/tasks/:id/archive` | admin | Archive a task |
| PATCH | `/tasks/:id/reactivate` | admin | Bring an archived task back |
| DELETE | `/tasks/:id` | admin | Delete an archived task for good |
| POST | `/tasks/:id/options` | admin | Add an option to a task |
| PATCH | `/tasks/:id/options/:optionId` | admin | Change an option |
| DELETE | `/tasks/:id/options/:optionId` | admin | Delete an option, or archive it if it was logged |
| POST | `/tasks/:taskId/complete` | member | Log a chore |
| GET | `/tasks/:taskId/completions` | member | List the logs of one task |
| GET | `/completions` | member | List all logs of the group |
| DELETE | `/completions/:id` | member | Delete a log on the day it was made |
| GET | `/health` | anyone | Check the API and the database |

## Structure

A request goes through these layers: `server.js` > `app.js` > `routes/` > `middleware/auth.js` > `controllers/` > `services/` > `models/` > MySQL.

| Folder or file | What it holds |
| --- | --- |
| `app.js` | The Express app. The tests load it without opening a port. |
| `server.js` | Connects to the database and starts the app. |
| `config/` | Reads `.env` and sets up the database connection. |
| `routes/` | The endpoints, with the auth and admin checks. |
| `middleware/` | The token, role and id checks, and the error handler. |
| `controllers/` | Read the request and send the response. |
| `services/` | The rules for groups and completions. |
| `models/` | The Sequelize models and how they link. |
| `utils/` | The token maker, the whole-number check for ids and amounts, and `AppError`, an error with an HTTP status. |
| `tests/` | One Jest and Supertest file per feature, and the test database setup. |
| `requests/` | Requests to try by hand in VS Code. |
