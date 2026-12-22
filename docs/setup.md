# Setup

The long version of "Run it" in the [README](../README.md).

You need Node.js 22.22 or newer and a running MySQL server. The checks in the browser and the README pictures also need Chrome.

## The API

1. Make an empty database, for example `chorelog_dev`.
2. Copy `backend/.env.example` to `backend/.env` and fill it in:

   | Variable | What it is |
   | --- | --- |
   | `PORT` | The port of the API. Empty: 3000. |
   | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | The MySQL connection. `DB_PORT` may be empty: then 3306. |
   | `JWT_SECRET` | A long random text that signs the logins. |
   | `JWT_EXPIRES_IN` | How long a login lasts, for example `7d`. |
   | `CORS_ORIGIN` | Only for a deploy where the app has another address than the API. Empty: no other site may call the API from a browser. |
   | `DB_PRIVATE_NETWORK` | `true` only when MySQL is on a private network that only the API reaches. Docker Compose sets it. |

3. Start it. It makes the tables on the first start, and stops with a clear message when a value is missing.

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

## Tests and checks

| Folder | Command | What it does |
| --- | --- | --- |
| `backend/` | `npm test` | Jest and Supertest. Needs MySQL, not the running API. It makes and empties its own database, `chorelog_test`. |
| `frontend/` | `npm test` | Vitest, with a fake API. |
| `frontend/` | `npm run test:flows` | The main flows in Chrome, after `npm run build` and with the API on. Each run makes 2 accounts and deletes them, so the limit on new accounts allows 5 runs in 15 minutes. |
| `frontend/` | `npm run speed` | The load and the slowest frames on a slow phone, after `npm run build` and with the API on. Add `-- --slow-network` for Slow 4G. |
| both | `npm run lint`, `npm run format` | oxlint and Prettier. |

GitHub Actions runs all of these except the speed check, on each pull request and each push to `main` that changes more than docs.

## Other commands

- **A ready-made chore list** for a household that exists, in `backend/`: `npm run load-chores -- <email> <starter|home>`, with the email of someone in it. A chore with a name that is there already is skipped. Add `--archive-others` to archive every other chore.
- **The README pictures**, in `frontend/`: `npm run readme:pictures`. It builds the app and takes the 4 pictures in `docs/` with invented people, in its own database, `chorelog_readme`. It needs MySQL, `backend/.env` and the packages of both folders, not a running API.
- **The API by hand:** the files in `backend/requests/`, with the REST Client extension for VS Code.

## Docker

With Docker Desktop, the API and its own MySQL run in containers, from `backend/`:

```
docker compose up --build
```

It reads `.env` for the database name, the password and the JWT values. The API answers on port 3000, so stop `npm run dev` first. The database has no port on your PC, and keeps its data in the volume `db_data`.
