# Setup

The long version of "Run it" in the [README](../README.md).

You need Node.js 24.15 or newer and a running MySQL server. The checks in the browser and the README pictures also need Chrome.

## The API

1. Make an empty database, for example `chorelog_dev`.
2. Copy `backend/.env.example` to `backend/.env` and fill it in:

   | Variable                                                  | What it is                                                                                                                                                                                                                            |
   | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `PORT`                                                    | The port of the API. Empty: 3000.                                                                                                                                                                                                     |
   | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | The MySQL connection. `DB_PORT` may be empty: then 3306.                                                                                                                                                                              |
   | `JWT_SECRET`                                              | A random text that signs the logins, of 32 characters or more. `.env.example` has a command that makes one. With a new one, everybody logs in again.                                                                                  |
   | `DB_PRIVATE_NETWORK`                                      | `true` only when MySQL is on a private network that only the API reaches. Docker Compose sets it.                                                                                                                                     |
   | `MAIL_API_KEY`, `MAIL_PROJECT_ID`, `MAIL_FROM`            | The link for a forgotten password goes out by [Scaleway Transactional Email](#the-mails). All of them or none. None on a PC: the mail is written in the terminal of the API.                                                          |
   | `APP_URL`                                                 | The address of the app, for the link in the mail, and the path it stands under, if it has one: [Under a path](#under-a-path). Empty on a PC: `http://localhost:5173`.                                                                 |
   | `TRUST_PROXY`                                             | Only on a host: how many proxies stand in front of the API, so the limits count the real address of a visitor. Empty on a PC: else anybody can fake their address. Empty on a host: the start warns. `0` says that there is no proxy. |

3. Start it. It makes the tables by itself, and stops with a clear message when a value is missing or wrong.

   ```
   cd backend
   npm install
   npm run dev
   ```

`npm run dev` starts again on each change and gives only the API. `npm start` does not start again, and [serves the built app too](#both-on-one-address).

## The mails

Only a host needs this. Each value is in the [console of Scaleway](https://console.scaleway.com):

1. Add the domain of the sender under "Transactional Email", with the DNS records that it shows, and wait until it is verified. `MAIL_FROM` is a sender on that domain, like `ChoreLog <hello@chorelog.example>`.
2. `MAIL_PROJECT_ID` is the ID of the project that has the domain.
3. Under "IAM", make an application, and a policy for it with only `TransactionalEmailEmailApiCreate`, on that project. This key can then send mails and nothing else.
4. Make an API key for that application. `MAIL_API_KEY` is its secret key, not its access key. Scaleway shows it once.

When a mail does not go out, the log of the API has a code, such as `MAIL_401`: `MAIL_` with the status that Scaleway gave. `MAIL_TIMEOUT`: no answer in 10 seconds. `MAIL_NO_ANSWER`, or a code such as `ENOTFOUND`: the service could not be reached. A mail that Scaleway took can still bounce: that shows only in its console.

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

## Under a path

The app can share a domain with other apps, such as `https://alp.example/chorelog`. One setting does it, `APP_URL`: give the same one to the build and to the API. To try it on a PC, put `APP_URL=http://localhost:3000/chorelog` in `backend/.env`, then, in Bash:

```
cd frontend
APP_URL=http://localhost:3000/chorelog npm run build
cd ../backend
npm start
```

Open http://localhost:3000/chorelog.

- **The build** takes the path out of `APP_URL`. The Docker image has a build argument with the same name, and Docker Compose passes it on from `.env`.
- **The API** answers only under the path: the app, its files and `/chorelog/api`. Any other address gets a 404 that says where the app is. Only the health check works without the path too, at `/api/health`, as a host asks the server itself.
- **The proxy** in front of the API sends the path on as it is: `/chorelog/points` stays `/chorelog/points`. It sends on `/chorelog` and all under `/chorelog/`. When it takes the path off, the app does not open.
- **A build for another path than `APP_URL` has:** the API stops at the start and says so. Build again with the same `APP_URL`.
- The path has only letters, digits, `-` and `_`, and big and small letters count.
- `npm run dev` is for the root: leave `APP_URL` empty for it, or set the same one in the terminal of `frontend/` too.

Only apps of the same owner may stand on that domain: [why](decisions.md#technique).

## The tables

At each start, the API runs the files in `backend/migrations/` that this database did not have yet, and keeps their names in the table `migrations`. To change a table, change its model and add a file, such as `2027-01-15-chore-color.js`:

```js
async function up({ context: sequelize }) {
  await sequelize.query(
    "ALTER TABLE chores ADD COLUMN color varchar(20) DEFAULT NULL",
  );
}

module.exports = { up };
```

- **One change in each file.** MySQL can't take back a change of a table: when a file fails halfway, its first part stays, and the next start runs the whole file again.
- **Never change a file that ran already.** Add a new one.
- **No way back:** after a start, older code can stop at its start with "The table ...". Copy the database first (`mysqldump`) when you may need the older code again.
- **Two starts at the same moment** are fine: the second one waits up to a minute for the first.
- **"The table ... has no column ...":** the model has a column that no migration makes. Or the database is from before the migrations: then empty it.

## Tests and checks

| Folder      | Command                                                   | What it does                                                                                                                                                                                                                                                                                                                                                              |
| ----------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/`  | `npm test`                                                | Jest and Supertest. Needs MySQL, not the running API. It makes and empties its own database, `chorelog_test`. A second run at the same time waits for the first.                                                                                                                                                                                                          |
| `frontend/` | `npm test`                                                | Vitest, with a fake API.                                                                                                                                                                                                                                                                                                                                                  |
| `frontend/` | `npm run test:flows`                                      | The main flows on a phone and on a computer, both at the same time, and the layout by the size of the window, in Chrome, on http://localhost:3000: run `npm run build`, then start the API with `npm start` and `RATE_LIMITS=off`. For another address, also one with a path, set `APP_URL`.                                                                              |
| `frontend/` | `npm run test:flows:phone`, `npm run test:flows:computer` | Only one of the two. With the limits on, as on the live site, run them one after the other, a minute apart: together they send more than 300 requests in a minute. Each makes 3 accounts and deletes them, so the limit on new accounts allows 3 runs in 15 minutes. It opens a trial too, and the limit on those allows 10 runs in a day, or until the API starts again. |
| `frontend/` | `npm run speed`                                           | The load and the slowest frames on a slow phone, after `npm run build` and with the API on. Add `-- --slow-network` for Slow 4G.                                                                                                                                                                                                                                          |
| `frontend/` | `npm run understand`                                      | Puts the code of now into [understand.md](understand.md). It happens by itself at each start of the app, build and test run, and on each save while `npm run dev` runs. `npm run understand:check` changes nothing, and fails when a block is old.                                                                                                                        |
| both        | `npm run lint`, `npm run format`, `npm run format:check`  | oxlint and Prettier.                                                                                                                                                                                                                                                                                                                                                      |

Run them before a push. GitHub Actions can run all of these except the speed check too, by hand: the Actions tab, "Run workflow".

## Other commands

- **A ready-made chore list** for a household that exists, in `backend/`: `npm run load-chores -- <email> <starter|file.json>`, with the email of someone in it. A list of your own is a JSON file of the same shape as `STARTER_CHORES` in `data/choreLists.js`: call it `chores.local.json`, as git ignores `*.local.json`. A chore with a name that is there already is skipped. Add `--archive-others` to archive every other chore.
- **The README pictures**, in `frontend/`: `npm run readme:pictures`. It builds the app and takes the 5 pictures in `docs/` with invented people, in its own database, `chorelog_readme`. It needs MySQL, `backend/.env` and the packages of both folders, not a running API.
- **The API by hand:** the files in `backend/requests/`, with the REST Client extension for VS Code.

## Docker

With Docker Desktop, ChoreLog and its own MySQL run in containers, from `backend/`:

```
docker compose up --build
```

It reads `.env` for the database name, the password, the JWT values and `APP_URL`. Open http://localhost:3000: one container has the app and the API. Stop `npm run dev` first, as it uses the same port. It runs as on a host, so without the `MAIL_` values nobody gets a link for a forgotten password. The database has no port on your PC, and keeps its data in the volume `db_data`.

A host builds the same image, but not with a gap in the privacy page: fill in `frontend/src/privacy/privacyFacts.js` first. For a test before that, set the build argument `DRAFT`, as `docker-compose.yml` does.
