# Setup

The long version of "Run it" in the [README](../README.md): the settings, every command, the tests, a phone on your Wi-Fi, and Docker.

You need Node.js 22.22 or newer (React Router 8 asks for it) and a running MySQL server. The browser checks and the README pictures also need Chrome.

## The API

1. Install the packages:

   ```
   cd backend
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in the values:

   | Variable | What it is |
   | --- | --- |
   | `PORT` | The port of the API. Default `3000`. |
   | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | The MySQL connection. `DB_PORT` may be empty: then 3306. Create the database `DB_NAME` first. |
   | `JWT_SECRET` | A long random string that signs the tokens. |
   | `JWT_EXPIRES_IN` | How long a token stays valid, for example `7d`. |
   | `CORS_ORIGIN` | Optional. The frontend's address, when it runs on another host than the API, for example `https://chorelog.example`. Empty: no other site may call the API from a browser. The dev server needs none. |
   | `DB_PRIVATE_NETWORK` | Optional. `true` only when MySQL is on a private network that only the API reaches. Docker Compose sets it. |

   The server stops at the start with a clear message if a value is missing.

3. Start it:

   ```
   npm run dev     # restarts on each change (nodemon)
   npm start       # plain start
   ```

   The tables are made on the first start.

To give a household a ready-made chore list: `npm run load-chores -- <email> <starter|home> [--archive-others]`. It loads a list from `data/choreLists.js` into that person's household, in the database of `.env`. A chore whose name is already active is skipped. `--archive-others` archives the household's other active chores.

For a database with dinners from before the kinds of dinner: `npm run sort-dishes` prints where each dish would go, and saves nothing. `-- --write` saves it. Run it once per database, after the API has started once. A chore that has kinds is skipped.

To try the API by hand, open the files in `backend/requests/` with the REST Client extension for VS Code.

## The frontend

In a second terminal, from the repo root, while the API runs:

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The dev server sends every `/api` call on to the API on port 3000. If you change `PORT`, change the proxy in `frontend/vite.config.js` too.

In VS Code, press Ctrl+Shift+B to start both at once. It runs the "Demo" task: the API and the frontend side by side, and the app opens in the browser.

### On a phone

To open the app on a phone on the same Wi-Fi, use the "Network" address that `npm run dev` prints.

For a test with two devices, open the Network address on the device that shares the invite too. The link uses the address in that tab. A link with `localhost` points back to the phone that opens it. Use a test household. Share its link only with people you want to invite.

## Tests and checks

| Folder | Command | What it does |
| --- | --- | --- |
| `backend/` | `npm test` | Jest and Supertest. Needs MySQL, but not the running server. Uses its own database, `chorelog_test`, which is made if it is missing and emptied at the start of each run. |
| `frontend/` | `npm test` | Vitest. Needs no API. |
| `frontend/` | `npm run test:flows` | The main flows in Chrome, after `npm run build` and with the API on: register, start a household, join it, log, Undo and delete the accounts. The app archives them, so the database of `.env` keeps 2 archived accounts and a closed household per run. |
| `frontend/` | `npm run speed` | The speed on a slow phone, after `npm run build` and with the API on. `-- --slow-network` gives the load on Slow 4G. |
| `frontend/` | `npm run build` | Builds the app into `frontend/dist/`. |
| both | `npm run lint`, `npm run format` | oxlint and Prettier. |

GitHub Actions (`.github/workflows/ci.yml`) runs the backend tests against MySQL, the frontend tests and build, the lint and format check of both, and the main flows in Chrome. It runs on each pull request and each push to `main` that changes more than docs.

## The README pictures

```
cd frontend
npm run readme:pictures
```

This takes every picture in the README again, from the app as it is now. It needs MySQL and `backend/.env`, with the packages of both folders installed. It builds the app, starts its own API on a free port and stops it at the end. The people in the pictures are invented. They live in their own database, `chorelog_readme`, which is made if it is missing and emptied at the start of each run. The database of `.env` is not touched.

## Docker

With Docker Desktop, the API and its own MySQL run in containers, from `backend/`:

```
docker compose up --build
```

It reads `.env` for `DB_NAME`, `DB_PASSWORD` and the JWT values. The API answers on port 3000; stop `npm run dev` first. The database has no port on your PC and keeps its data in the `db_data` volume.
