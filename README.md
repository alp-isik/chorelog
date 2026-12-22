# ChoreLog

[![CI](https://github.com/alp-isik/chorelog/actions/workflows/ci.yml/badge.svg)](https://github.com/alp-isik/chorelog/actions/workflows/ci.yml)

A phone app for the chores of a household. Log a chore with one tap, earn points for it, and see who did what. A React app on a REST API with Express and MySQL.

<p align="center">
  <img src="docs/screenshot.webp" width="400" alt="The Chores page on a phone, by day and by night: the points of this month in the color of each person, and a round check on each chore to log it, with who did it today">&nbsp;
  <img src="docs/dinner.webp" width="400" alt="Logging a dinner: first the kinds, like Pasta, Pizza and Soup, then the dishes under Pasta">
</p>

- **One tap logs a chore.** Undo waits in the row for 8 seconds and in the log sheet until midnight, and a double tap counts once.
- **Dinner asks what it was:** first the kind, then the dish. A new dish finds its kind by its name.
- **You see what is done already.** "Elias, 18:05 2× today": the cats have had their dinner.
- **Your usual chores are on top**, each in the same place from day to day.
- **Everyone has a color**, in the points, the bars and the logs.
- **A race with a podium:** points, streaks, prizes from 5 days in a row to a whole year, and a winner for every month.
- **Points stay fair.** When a chore gets more points, the logs from before get them too.
- **People join with a code or a link.** Admins set up the chores, members log them.
- **Made for a phone:** light and dark mode, large text, and its own icon on the Home Screen.

Every feature, with its small rules: [docs/features.md](docs/features.md).

<p align="center">
  <img src="docs/household.webp" width="400" alt="The Points page by day: a podium, everyone's points this month and their streaks. The People page by night: your color, everyone at home with their role, and a plus to invite someone">&nbsp;
  <img src="docs/stats.webp" width="400" alt="How often each chore was done, with bars in the colors of the people, and the page of one chore: who did it last, the last 10 days and the share of each person">
</p>

ChoreLog is built for our own home. It is a rebuild of an older PHP chore app from our household, made for a phone in one hand.

## Interesting in the code

- **Nothing twice, nothing lost.** Each new log carries a random id, so a second try after a lost answer gives back the first log, also when both arrive at the same moment.
- **Safe at the same moment.** Joins, leaves and role changes lock the household's row, so it never ends up without an owner.
- **Points are never stored.** The API works them out on each read, from the chore as it is now.
- **One scoreboard.** A week starts on Monday in the household's time zone, also for a member who travels.
- **Hard to guess.** Wrong logins and invite codes are limited, and a login with an unknown email takes as long as one with a wrong password.
- **Tested at three levels.** The API against a real MySQL, the pages with Testing Library, and the main flows in Chrome, all on GitHub Actions.

More: [the API and its rules](docs/api.md), [where things are in the code](docs/structure.md), [why it is so](docs/decisions.md), [the plan](PLAN.md) and [the devlog](devlog/README.md).

## Tech stack

- **Backend:** Node.js, Express 5, MySQL with Sequelize 6, JWT and bcryptjs, Luxon, helmet and express-rate-limit, Jest and Supertest.
- **Frontend:** React 19 with Vite, React Router, Tailwind CSS 4, Vitest and React Testing Library, Playwright.
- **Build and test:** Docker Compose for the API and MySQL, GitHub Actions, oxlint and Prettier.

## Run it

You need Node.js 22.22 or newer and a running MySQL server with an empty database, for example `chorelog_dev`.

1. Start the API. Copy `backend/.env.example` to `backend/.env` first, and fill in the MySQL login and a `JWT_SECRET`.

   ```
   cd backend
   npm install
   npm run dev
   ```

2. Start the app in a second terminal, from the repo root, and open http://localhost:5173.

   ```
   cd frontend
   npm install
   npm run dev
   ```

`npm test` runs the tests, in each of the two folders. After a change to the look, `npm run readme:pictures` in `frontend/` takes the pictures above again.

The settings, a phone on your Wi-Fi, Docker and every other command: [docs/setup.md](docs/setup.md).

## License

© 2026 Alp Işık. All rights reserved. No license, on purpose: you can read the code and learn from it, but not reuse it.
