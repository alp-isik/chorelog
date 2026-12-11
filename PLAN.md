# ChoreLog: plan

What comes next. Done work moves to the [devlog](devlog/README.md). The rules and design decisions of the API and the frontend are in [CLAUDE.md](CLAUDE.md).

## Now

- First: review the `afk` branch before new work here. Its report is in `HANDOFF.md` on that branch.
- **Old test data over the new limits** (2026-12-10): `chorelog_dev` has 3 afk test chores at 2147483647 points (ids 206, 264, 281, all named `afk-...`) and 1 log with quantity 2147483647 (id 47), from the first afk run. They are over the new limits and give huge totals. Not changed: lower their points or delete them after Alp's yes.
- **Not checked yet:**
  - The focus moves and page titles with a real screen reader (NVDA).
  - The app on a real phone over Wi-Fi. The Windows firewall may block the Vite port 5173.

## Next

- **Decided in the afk review (2026-12-11), to build** (Alp: "all yes as you picked"):
  - README: the app first (a short "Why" and an "In the app" part), the API details lower.
  - PLAN.md goes public: drop the line on Markus's view of the name; move the test logins and the PC name to `CLAUDE.local.md`.
  - A deleted member shows as "Deleted member" on old logs; the points stay.
  - Remove (in a chore's options, where Save was) asks first.
  - Login answers as slowly for an unknown email as for a wrong password; "Log out everywhere" on the Profile page.
  - Ask for `/auth/me` before the script has loaded (about 0.6 s on Slow 4G).
  - The code-shape refactors C1 to C11 from the afk review, in one session, with the tests as the check.
  - A deleted account's email gets a random part, `deleted-<id>-<random>@deleted.invalid`, and the domain check goes. Change the "Archive, don't delete" line in `CLAUDE.md` with it.
  - A message after an archive; "Delete category" and "Delete for good" in red like the other deletes.
  - Backend lint and format: oxlint and Prettier, like the frontend, in CI.
  - `CLAUDE.md`: a phone clock more than 2 minutes fast gets a 400 (line 112); the date range in lines 68 and 99; the start case of `RequireNoHousehold` in line 109.
  - Dependabot (glob, minimatch, uuid in `backend/package-lock.json`): as up to date as possible (Alp: "id do everything as up to date as possible"). A plain update does not fix them: Sequelize 6 pins uuid 8, and the newest nodemon and Jest pull the old minimatch and glob. Try npm `overrides` to the newest versions, and keep them only if all tests pass.
- **Talk about the limits again** (Alp, 2026-12-10: "we might discuss quantities and points again later"). Today: at most 100 points for a chore or an option, at most 10 in one log (see Decisions, "Fair limits").

- **Speed pass (FPS and size).** 60 fps at all times is the floor, on scroll, page changes and the log animations; the aim is the screen's refresh rate. Also make the download small. A limit needs proof (a measurement or the docs). Alp (2026-12-10): "60 is base goal, our aim is higher".
  - Measured 2026-12-11 with `npm run speed` (a phone screen, a 4x slower processor): the scroll and the later logs stay under 17 ms a frame (60 fps). A tab change has up to 3 frames over 17 ms (slowest 18 to 36 ms, Profile the slowest), and the first log 1 to 4 (30 to 36 ms). The download is 98 KB of script and 112 KB of fonts. On Slow 4G the chores show after 3.6 s: the script (to 1.7 s), then `/auth/me` (to 2.3 s), then the 4 data calls (to 3.3 s), which share the line with the fonts.
  - Next, each needs a choice: ask for `/auth/me` before the script has loaded (saves about 0.6 s on Slow 4G, touches the login), or static Shantell Sans weights in place of the variable font (fewer font bytes, a new package). Loading the admin pages later saves only about 5 KB.
- **Look touch-up.** Dark mode first: the light mode looks cuter. Alp kept the first step (2026-12-10: "i like the after better"). Next steps with Alp's eye on each one.
- **Load our own chore list on a real server**, when the app is deployed: `npm run load-chores -- <email> home` (`HOME_CHORES` in `backend/data/choreLists.js`). Done in this PC's `chorelog_dev` on 2026-12-08.
- **From the afk review (2026-12-10), not decided yet:** the deploy as the one Now item (Alp: "idk"); a "Delete account" link on /start for a person with no household; the Household page h1 says "Points" but its tab says "Household"; labels on the 4 tabs again (icons only was for 5 tabs); a web app manifest and apple-touch-icon for "Add to Home Screen"; a README picture of 3 pages with real names; the frontend topics (react, tailwindcss, vite) on GitHub, next to the 8 backend topics; a short glossary (group = household, task = chore, completion = log).
- **Ideas from Alp:**
  - Streak prizes, like Duolingo (Alp, 2026-12-10: "duolingofy the streak"): the profile streak gives a small prize at 5, 10, 20, 50, 100 and 365 days in a row, like a badge and a short celebration. Pick the prizes and where they show before building.
  - Flag unfair points: a member flags a chore's points as unfair, with a note. Admins see the flags, and change the points or answer.
  - More than chores: we also track what we did, like in Markus's app. "Gym time" gets options for the workout, and "Cook a meal" a way to say what we ate (a note, or options). Then it is a household log, not only a chore app: think of a new app name.
- **Form checks, ideas from the new form rule** (2026-12-09):
  - The browser's own bubble for `required` and `min` comes before the code checks, in other words than the app, and without `aria-invalid`. Pick one: `noValidate` and the app's own messages, or the bubble for every limit.
  - The limits are copied by hand: names (50, 255, 30), points (100), the amount in one log (10), passwords (8 characters, 72 bytes). No form checks the 72-byte password limit. One shared list, or a test that compares them with the API.
- **README GIF**, when the look is final (after the touch-up): the main flow, to replace `docs/screenshot.webp`.
- **QR codes** made from the invite code. Belongs in the frontend.
- **Walk Alp through the code**, at some point, not before the 16 Dec interview (Alp, 2026-12-10: "leetcode is the most important"). One file at a time: `models/TaskCompletion.js`, `models/index.js`, `middleware/auth.js`, `app.js` and `server.js`, `utils/AppError.js` with `middleware/errorHandler.js`, then each controller and service.
- **Smaller:**
  - Password reset ("forgot password"). Needs the app to send emails.
- **Before a deploy:**
  - Replace `sync({ alter: true })` with migrations.
  - Set `CORS_ORIGIN` in the server's `.env` to the frontend's address, if the frontend gets its own host.
  - Set Express `trust proxy` to match the host, so the rate limits count each phone's real address. Without it, every request through a proxy has one address, so the register limit, the login limit per address and the general limit count all users together.
  - Move the token from `localStorage` to an httpOnly cookie, so a script on the page can't read it. Changes the backend auth.
  - Hosting: Railway Hobby with its MySQL template, EU West (picked 2026-12-11; see Hosting in `looked-into.md` in `claude-config`). Sign Railway's DPA before real people's data goes in.
  - A `JWT_SECRET` of at least 32 random bytes: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.
  - In `docker-compose.yml`, let the API use its own MySQL user with rights only on `DB_NAME`, not `root`.
- **Parked ideas:**
  - Before and after photos on a completion, optional. Needs file upload, image storage, size limits and cleanup on delete.
  - A "not done in a while" view: tasks sorted by their last completion. Needs no new field. Markus's app has a list like this, and an "every N days" field that no chore uses. Our old `frequency` field was never read and was removed with the cooldown (4 Oct 2026): this view gives the value without a setting per chore.

## Decisions

- **Two chores may have the same name** (2026-12-11, afk review): no check for it. Alp said no to the block.
- **`GET /tasks/:taskId/completions` stays for now** (2026-12-11): the app does not use it. Alp: "if we arent gonna use it for something we can remove it keep it for now".

- **A deleted account frees its email** (2026-12-10, Alp: "then if they want they can reregister"): the email becomes `deleted-<id>@deleted.invalid`, so the real one is no longer stored and can register again. The row stays, archived, so the household's logs keep their points and name.

- **Fair limits** (2026-12-10): at most 100 points for a chore or an option, and at most 10 in one log (more: log it again). Alp: "we wanna keep it fair, as fair as possible". A second option with the same name on one chore is refused, "Push" and " push " too (Alp: "yes refuse"). A second tap on the same chore within 1 second is ignored, so quick taps send one log.
- **Name: ChoreLog** (2026-12-10). Was ChoreSync, the name of Markus's first app (Alp: "markus doesnt like me using his apps name", "its not only a chore app"). Only English names (Alp). Checked online: no app is called ChoreLog. The databases are `chorelog_dev` and `chorelog_test`; the saved login and theme move from the `choresync.*` keys once (`frontend/index.html`).
- **"Your usual" on the chores page** (2026-12-10, afk run): an idea from Markus's app (take the idea, not the look: his has wide tables and ALL CAPS). Your top 3 chores of the last 30 days, each logged at least twice, in a group above the categories while "All" shows. They show in their category too. Loaded once per visit, so a log never moves a row under your finger, and the list waits for it. The profile uses the same rule (`usualChores` in `profile/stats.js`), so the two lists match.
- **Shantell Sans for names too** (2026-12-08): chores, people and the household, like the headings. Atkinson Hyperlegible stays for small details, times, points and forms: it was picked to be easy for kids to read. Tried Shantell everywhere first, then took the middle way. Alp: "the room names look nice but the chore names themselves look off", and on keeping it for the whole app: "Shantell gives handwritten vibes, like something on the fridge with a magnet".
- **Category buttons that wrap, folded away** (2026-12-08). A row that scrolled sideways came first, then a dropdown. Alp chose the buttons: "the room dropdown is not very cute". They fold like "Last 7 days": a "Category: Kitchen" row with a chevron at the side opens them, so closed they take one line. A pick keeps them open. Alp: "maybe I'm just navigating through". Called "Category", not "Room": Trash and Errands are not rooms (Alp).
- **Wrinkled paper background, made in code** (2026-12-08): SVG noise in `src/index.css`, in both modes. Not the downloaded Freepik image: its free license needs a credit line, the file is big, and it has no dark version. Alp's idea.
- **Passwords have at least 8 characters** (2026-12-08), for register and change. Changing the email or the password needs the current password.

- **Tabs: Chores, Household, Manage (admins), Profile, icons only** (2026-12-08). Household starts with the points board, then the people and roles, the invite code, and the name and time zone. Profile is about you: stats, logs, name, log out, leave and delete. Labels did not fit 5 tabs on a 320px phone, so they are for screen readers only. Alp: "put the household stuff to the 2nd tab, where we have the comparison".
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
