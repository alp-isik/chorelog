# Setup

The long version of "Run it" in the [README](../README.md).

You need Node.js 24.15 or newer and a running MySQL server. The checks in the browser and the README pictures also need Chrome.

## The API

1. Make an empty database, for example `chorelog_dev`.
2. Copy `backend/.env.example` to `backend/.env` and fill it in:

   | Variable | What it is |
   | --- | --- |
   | `PORT` | The port of the API. Empty: 3000. |
   | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | The MySQL connection. `DB_PORT` may be empty: then 3306. |
   | `JWT_SECRET` | A random text that signs the logins, of 32 characters or more. `.env.example` has a command that makes one. With a new one, everybody logs in again. |
   | `JWT_EXPIRES_IN` | How long a login lasts, for example `7d`. |
   | `DB_PRIVATE_NETWORK` | `true` only when MySQL is on a private network that only the API reaches. Docker Compose sets it. |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | The mail service that sends the link for a forgotten password. All of them or none, and `SMTP_PORT` may be empty: then 587. None on a PC: the mail is written in the terminal of the API. |
   | `APP_URL` | The address of the app, for the link in the mail. Empty on a PC: `http://localhost:5173`. |
   | `TRUST_PROXY` | Only on a host: how many proxies stand in front of the API, so the limits count the real address of a visitor. Empty on a PC: else anybody can fake their address. |

3. Start it. It makes the tables by itself, and stops with a clear message when a value is missing or wrong.

   ```
   cd backend
   npm install
   npm run dev
   ```

`npm run dev` starts again on each change, `npm start` does not.

## The app

In a second terminal, from the repo root, while the API runs:

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The dev server sends every `/api` call to port 3000. With another `PORT`, change the proxy in `frontend/vite.config.js` too.

In VS Code, Ctrl+Shift+B starts both and opens the app.

**On a phone** on the same Wi-Fi, open the "Network" address that `npm run dev` prints. To test an invite with two devices, share it from that address too: a link with `localhost` points back to the phone that opens it.

## Both on one address

On a host, the API serves the built app too. To see it like that on a PC:

```
cd frontend
npm run build
cd ../backend
npm start
```

Open http://localhost:3000. The API looks for the build in `frontend/dist` when it starts, so start it after the first build. It shows the last build, not your latest change: for that, use port 5173.

## The tables

At each start, the API runs the files in `backend/migrations/` that this database did not have yet, and keeps their names in the table `migrations`. To change a table, change its model and add a file, such as `2027-01-15-task-color.js`:

```js
async function up({ context: sequelize }) {
  await sequelize.query('ALTER TABLE tasks ADD COLUMN color varchar(20) DEFAULT NULL')
}

module.exports = { up }
```

- **One change in each file.** MySQL can't take back a change of a table: when a file fails halfway, its first part stays, and the next start runs the whole file again.
- **Never change a file that ran already.** Add a new one.
- **Two starts at the same moment** are fine: the second one waits up to a minute for the first.
- **"The table ... has no column ...":** the model has a column that no migration makes. Or the database is from an older version of the app, from before the migrations: then empty it, or start the version of 24 December 2026 (`9808460`) on it once.

## Tests and checks

| Folder | Command | What it does |
| --- | --- | --- |
| `backend/` | `npm test` | Jest and Supertest. Needs MySQL, not the running API. It makes and empties its own database, `chorelog_test`. |
| `frontend/` | `npm test` | Vitest, with a fake API. |
| `frontend/` | `npm run test:flows` | The main flows in Chrome, on http://localhost:3000: run `npm run build`, then start the API. For another address, set `APP_URL`. Each run makes 2 accounts and deletes them, so the limit on new accounts allows 5 runs in 15 minutes. It opens a trial too, and the limit on those allows 10 runs in a day, or until the API starts again. |
| `frontend/` | `npm run speed` | The load and the slowest frames on a slow phone, after `npm run build` and with the API on. Add `-- --slow-network` for Slow 4G. |
| both | `npm run lint`, `npm run format` | oxlint and Prettier. |

Run them before a push. GitHub Actions can run all of these except the speed check too, by hand: the Actions tab, "Run workflow".

## Other commands

- **A ready-made chore list** for a household that exists, in `backend/`: `npm run load-chores -- <email> <starter|home>`, with the email of someone in it. A chore with a name that is there already is skipped. Add `--archive-others` to archive every other chore.
- **The README pictures**, in `frontend/`: `npm run readme:pictures`. It builds the app and takes the 4 pictures in `docs/` with invented people, in its own database, `chorelog_readme`. It needs MySQL, `backend/.env` and the packages of both folders, not a running API.
- **The API by hand:** the files in `backend/requests/`, with the REST Client extension for VS Code.

## Docker

With Docker Desktop, ChoreLog and its own MySQL run in containers, from `backend/`:

```
docker compose up --build
```

It reads `.env` for the database name, the password and the JWT values. Open http://localhost:3000: one container has the app and the API. Stop `npm run dev` first, as it uses the same port. It runs as on a host, so without the `SMTP_` values nobody gets a link for a forgotten password. The database has no port on your PC, and keeps its data in the volume `db_data`.

A host builds the same image, but not with a gap in the privacy page: fill in `frontend/src/privacy/privacyFacts.js` first. For a test before that, set the build argument `DRAFT`, as `docker-compose.yml` does.
