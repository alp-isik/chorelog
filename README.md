# ChoreLog

An app for the chores of any household, on a phone and on a computer: a family, a couple or a shared flat. Log a chore with one tap, earn points for it, and see who did what. A React app on a REST API with Express and MySQL.

It is not online yet: [the plan](PLAN.md) has the steps to get there. Until then, you can [run it](#run-it) on your own computer.

<p align="center">
  <img src="docs/computer.webp" width="820" alt="The Chores page on a computer: the rooms of both floors at the side, your usual chores and the ones of the whole home in the middle, and two notes at the right, with the points of this month and tonight's dinner">
</p>
<p align="center">
  <img src="docs/screenshot.webp" width="400" alt="The Chores page on a phone, by day and by night: the points of this month in the color of each person, a row with the rooms, and a round check on each chore to log it, with who did it today">&nbsp;
  <img src="docs/dinner.webp" width="400" alt="Logging a dinner: first the kinds, like Pasta, Pizza and Soup, then the dishes under Pasta">
</p>

- **One tap logs a chore**, with Undo right there. Your usual chores are on top.
- **You see what is done already.** "✓ Elias, Ida": the cats have had their breakfast and their dinner.
- **Room by room, if you want it:** pick your rooms and floors, and log the vacuuming of the whole home with one tap, or only a floor or a room. Each room says who did what there last.
- **Dinner asks what it was:** first the kind, then the dish. A new dish finds its kind by its name.
- **A race with a podium:** points, streaks, prizes, and a winner for every month. Everyone has their own color. An admin can turn all of it off.
- **Days off:** mark them for yourself, also afterwards. Your streak waits, and nobody asks why.
- **People join with a code or a link.** Admins set up the chores, members log them.
- **Try the app without an account:** a button opens a household with invented people, only for you. It is deleted a day later, or you keep it with an account.
- **A page for a phone and one for a computer:** on a phone it has its own icon on the Home Screen, and on a computer the rooms, the chores, the points and tonight's dinner stand side by side. Both have a light and a dark mode and work with large text.

<p align="center">
  <img src="docs/household.webp" width="400" alt="The Points page by day: a podium, everyone's points this month and their streaks. The People page by night: your color, everyone at home with their role, and the button to invite someone">&nbsp;
  <img src="docs/stats.webp" width="400" alt="The rooms of a home by floor, each with what was done there last, by whom and when, and the page of one chore: who did it last, the last 10 days and the share of each person">
</p>

## Interesting in the code

**Start here:** [Understand the app](docs/understand.md) follows one tap on Log through all of the code, from the finger to MySQL and back, in about 20 minutes.

- **Nothing twice, nothing lost.** Each new log carries a random id, so a second try after a lost answer gives back the first log, also when both arrive at the same moment.
- **Safe at the same moment.** Joins, leaves and role changes lock the household's row, so it never ends up without an owner.
- **Points are never stored.** The API works them out on each read. When a chore gets more points, its old logs get them too.
- **One scoreboard.** A week starts on Monday in the household's time zone, also for a member who travels.
- **Hard to guess.** Wrong logins and invite codes are limited, and a login with an unknown email takes as long as one with a wrong password. A link for a forgotten password works once, and the database has only its hash.
- **Tested at three levels.** The API against a real MySQL, the pages with Testing Library, and the main flows in Chrome, on a phone with touch and on a computer with a mouse. GitHub Actions can run them all.

## Tech stack

- **Backend:** Node.js, Express 5, MySQL with Sequelize 6, JWT, Luxon, Jest and Supertest.
- **Frontend:** React 19 with Vite, React Router, Tailwind CSS 4, Vitest, Testing Library and Playwright.
- **Build and test:** Docker Compose, GitHub Actions, oxlint and Prettier.

## Run it

You need Node.js 24.15 or newer and a running MySQL server with an empty database, for example `chorelog_dev`.

1. Copy `backend/.env.example` to `backend/.env`, and fill in the MySQL login and a `JWT_SECRET` of 32 characters or more.
2. Start the API:

   ```
   cd backend
   npm install
   npm run dev
   ```

3. Start the app in a second terminal, from the repo root, and open http://localhost:5173:

   ```
   cd frontend
   npm install
   npm run dev
   ```

`npm test` runs the tests, in each of the two folders. A phone on your Wi-Fi, Docker and every other command: [docs/setup.md](docs/setup.md).

## More

- [What the app does](docs/features.md), every feature
- [The API](docs/api.md), every endpoint
- [Where things are](docs/structure.md) in the code
- [Decisions](docs/decisions.md), and [the look](docs/look.md)
- [The devlog](devlog/README.md): the road from an older PHP app to this one

## License

© 2026 Alp Işık. All rights reserved. No license, on purpose: you can read the code and learn from it, but not reuse it.
