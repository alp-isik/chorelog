# ChoreSync: plan

What comes next. Done work moves to the [devlog](devlog/README.md). The rules and design decisions of the API and the frontend are in [CLAUDE.md](CLAUDE.md).

## Now

The review fixes from 2026-12-09 are built (see the devlog).

- **New app name, first** (Alp, 2026-12-10: "its not only a chore app. also markus doesnt like me using his apps name. this we need to do now"). The app becomes a household log: chores, meals, workouts, and rankings over time (like which dish we ate most this month). The name is not picked yet. Checked online 2026-12-10: taken: OurChores, ChoreScore, Dusted, Homelog. Free: ChoreLog, Housework, Pitch In, Homerun, Nestwork, Dugnad (only "Dugnado", a volunteer app, is close). Also free: Clean Sweep (Sweepy is close), Home Team. Taken: Tidyhive (a student chore project with the same stack). Alp said no to Homerun (baseball), Nestwork, Who Did What and Dugnad: English names only. The rename touches the GitHub repo, the folder, the packages, the page titles, the docs and the `choresync.*` storage keys (keep a login across the change).
- **Branch `afk`** (2026-12-10): an afk run, not merged yet. Review and merge it on this PC.
- **Fixes from the code review of the afk branch** (2026-12-10):
  - With no categories (every new household), all chores look like part of "Your usual": show a heading like "All chores" over the rest when "Your usual" shows (`tasks/ChoreList.jsx`).
  - One failed request hides the whole Household page, invite code too: keep the invite and details sections outside the points error (`pages/HouseholdPage.jsx`).
  - The profile's "Your usual" still shows archived chores: leave them out, like the chores page (`pages/ProfilePage.jsx`, comment in `profile/stats.js`).
  - After a role change the focus goes to the h1 and the page jumps to the top: use `preventScroll`, or focus near the list.
- **Fixes decided by Alp** (2026-12-10, from the user test):
  - Refuse a second option with the same name on one chore ("Push" and " push "). Alp: "yes refuse".
  - Ignore a second tap on the same chore for about 1 second, so 5 quick taps send 1 log.
  - A top limit of 10 for the quantity in one log (the "x3" on one log). More than 10: log it again.
  - A top limit of 100 points for a chore and for each option, in the API and the forms, instead of 2147483647. Alp: "we wanna keep it fair, as fair as possible". Check the chores in the dev database and `backend/data/choreLists.js` first.
- **Not checked yet:**
  - The focus moves and page titles with a real screen reader (NVDA), and long names at 320px wide.
  - The app on a real phone over Wi-Fi. The Windows firewall may block the Vite port 5173.
  - In Chrome (only in tests): the "Earlier" time picker.
- **Clean up on the PC MWAI-GAME-COMP:** its `choresync_dev` has throwaway "Starter Check" (2) and "Account Check" households and accounts from 2026-12-08. Delete them when convenient.

## Next

- **Look touch-up.** Dark mode first: the light mode looks cuter.
- **Load our own chore list on a real server**, when the app is deployed: `npm run load-chores -- <email> home` (`HOME_CHORES` in `backend/data/choreLists.js`). Done in this PC's `choresync_dev` on 2026-12-08.
- **Ideas from Alp:**
  - Streak prizes, like Duolingo (Alp, 2026-12-10: "duolingofy the streak"): the profile streak gives a small prize at 5, 10, 20, 50, 100 and 365 days in a row, like a badge and a short celebration. Pick the prizes and where they show before building.
  - Flag unfair points: a member flags a chore's points as unfair, with a note. Admins see the flags, and change the points or answer.
  - Pick a date range on the points board, next to Week, Month and All time. Needs `from` and `to` on `GET /group/points`.
  - More than chores: we also track what we did, like in Markus's app. "Gym time" gets options for the workout, and "Cook a meal" a way to say what we ate (a note, or options). Then it is a household log, not only a chore app: think of a new app name.
- **Form checks, ideas from the new form rule** (2026-12-09):
  - The browser's own bubble for `required` and `min` comes before the code checks, in other words than the app, and without `aria-invalid`. Pick one: `noValidate` and the app's own messages, or the bubble for every limit.
  - The limits are copied by hand: names (50, 255, 30), points (2147483647), passwords (8 characters, 72 bytes). No form checks the 72-byte password limit. One shared list, or a test that compares them with the API.
- **README picture.** Add a screenshot or GIF when the frontend shows something.
- **QR codes** made from the invite code. Belongs in the frontend.
- **Walk Alp through the code**, one file at a time: `models/TaskCompletion.js`, `models/index.js`, `middleware/auth.js`, `app.js` and `server.js`, `utils/AppError.js` with `middleware/errorHandler.js`, then each controller and service.
- **Smaller:**
  - "Delete my account": set `User.isActive` to false. It is checked everywhere, but nothing sets it yet. An owner must hand over the household first, like for leave.
  - Password reset ("forgot password"). Needs the app to send emails.
  - `config/mysqlAuth.js` trusts only `localhost`, `127.0.0.1` and `::1`. With Docker Compose the host is a service name like `db`: switch to a `.env` flag then.
- **Before a deploy:**
  - Tell the household: every phone is logged out once when the `tokenVersion` change ships, because older tokens have no `ver`. Log in again once.
  - Replace `sync({ alter: true })` with migrations.
  - Limit `cors()` to the frontend's address. Today it allows every origin.
  - Set Express `trust proxy` to match the host, so the rate limits count each phone's real address. Without it, every request through a proxy has one address, so the register limit, the login limit per address and the general limit count all users together.
  - Move the token from `localStorage` to an httpOnly cookie, so a script on the page can't read it. Changes the backend auth.
  - Docker and CI: a Dockerfile, a `.dockerignore`, a compose file with MySQL and a health check, and a GitHub Actions workflow that runs the tests with a MySQL service. Start from my bed-2 files: `1st-semester/assignments/ca2-facts-api/.github/workflows/CI.yml`, `1st-semester/13-ci-class-demo/class-demo/Dockerfile` and `1st-semester/05-docker-compose-todo-api/docker-compose.yml`.
  - Hosting: the API needs a server with MySQL. Shelved until the frontend works (see Hosting in `looked-into.md` in `claude-config`).
- **Parked ideas:**
  - Before and after photos on a completion, optional. Needs file upload, image storage, size limits and cleanup on delete.
  - A "not done in a while" view: tasks sorted by their last completion. Needs no new field. Markus's app has a list like this, and an "every N days" field that no chore uses. Our old `frequency` field was never read and was removed with the cooldown (4 Oct 2026): this view gives the value without a setting per chore.

## Decisions

- **"Your usual" on the chores page** (2026-12-10, afk run): an idea from Markus's app (take the idea, not the look: his has wide tables and ALL CAPS). Your top 3 chores of the last 30 days, each logged at least twice, in a group above the categories while "All" shows. They show in their category too. Loaded once per visit, so a log never moves a row under your finger, and the list waits for it. The profile uses the same rule (`usualChores` in `profile/stats.js`), so the two lists match.
- **Shantell Sans for names too** (2026-12-08): chores, people and the household, like the headings. Atkinson Hyperlegible stays for small details, times, points and forms: it was picked to be easy for kids to read. Tried Shantell everywhere first, then took the middle way. Alp: "the room names look nice but the chore names themselves look off", and on keeping it for the whole app: "Shantell gives handwritten vibes, like something on the fridge with a magnet".
- **Category buttons that wrap, folded away** (2026-12-08). A row that scrolled sideways came first, then a dropdown. Alp chose the buttons: "the room dropdown is not very cute". They fold like "Last 7 days": a "Category: Kitchen" row with a chevron at the side opens them, so closed they take one line. A pick keeps them open. Alp: "maybe I'm just navigating through". Called "Category", not "Room": Trash and Errands are not rooms (Alp).
- **Wrinkled paper background, made in code** (2026-12-08): SVG noise in `src/index.css`, in both modes. Not the downloaded Freepik image: its free license needs a credit line, the file is big, and it has no dark version. Alp's idea.
- **Passwords have at least 8 characters** (2026-12-08), for register and change. Changing the email or the password needs the current password.

- **Tabs: Chores, Household, Manage (admins), Profile, icons only** (2026-12-08). Household starts with the points board, then the people and roles, the invite code, and the name and time zone. Profile is about you: stats, logs, name, log out and leave. Labels did not fit 5 tabs on a 320px phone, so they are for screen readers only. Alp: "put the household stuff to the 2nd tab, where we have the comparison".
- **Starter chores** (2026-12-08): a new household can start with 16 common chores, by a tick box that is on by default. Demo Household has the same set. Households that exist keep their chores. Alp's idea.
- **Our own chore list** (2026-12-08): `HOME_CHORES` is Markus's list (78 chores) cleaned up to 52, in 9 categories with short names and Other. A chore done every day stays one tap; rare steps of the same job are one chore with options. The priority says how much a chore matters (high: the cats' food and water, bins on pickup day). Alp kept these guesses: "Gym time compensation" is "Gym time" (5 points), both cat food refills and both sand chores stay, "Fix or install something" is 3 points and Dinner 2. "Clean the toilet" was missing and is added.
- **Profile stats are worked out in the browser** (2026-12-08) from `GET /completions` (all of the household's logs) and the points per period. Add a backend route for them if a big household makes the page slow.

- **A tab bar at the bottom, and no text links** (2026-12-08). Pages in a household are reached from the bar (see the tabs decision above), not from "Back to..." links. Actions are buttons. Alp: "a bottom bar, where we navigate through things instead of back to this back to that", and on underlined links: "it looks so html".

- **One tap logs a simple chore** (2026-12-08). A tap anywhere on a simple chore's row logs 1, now (Alp's idea). The "⋯" button next to it opens the panel for an amount, an earlier time or a note. A chore with options or a required note has no default, so a tap opens the panel. Undo is the safety net for a stray or double tap, in the message after a log and in the list.
- **The admin page comes before points** (2026-12-08). Nobody can add chores in the app until it exists.

- **The frontend comes before more backend features.** The app has a real user (a rebuild of Markus's PHP chore app), so a working frontend has the most value. The backend gets only what the frontend needs to start.
- **Households: own accounts, household optional** (2026-12-08). Simpler than one-person groups that were deleted on join, and that design had a race that could delete a user. Not the Netflix model (one login, profiles inside): each person has their own login on their own phone.
- **Owner, admins, members** (2026-12-08). Everyone equal was the first idea, but a parent with a kid needs control. One owner who can't be removed or demoted, and only the owner gives the admin role, so admins can't demote each other and a household never loses its owner. Details in `CLAUDE.md`.
- **Frontend stack: Vite, React, React Router, Tailwind, plain JavaScript and `fetch`** (2026-12-08). Alp knows them all and reads JavaScript better than TypeScript. No React Query or axios until plain `fetch` hurts. The plan was reviewed by a fresh agent against the API code.
- **Invite codes come with the rebuild.** Joining by group id lets anyone in.
- **Times are stored in UTC; a day is the household's day** (2026-12-08). The phone sends exact moments with a time zone. "This week" and "this month" start in the household's time zone, so a member who travels sees the same scoreboard. The undo window is 24 hours, not "the same day", so it needs no time zone.
- **Left as it is:** no time limit on database queries.
- **`npm audit` shows 2 moderate** (`uuid` inside `sequelize`). The offered fix installs Sequelize 3, which breaks the app. Check again when Sequelize has a new release.
- **No license on purpose.** People can read the code, but not reuse it.
