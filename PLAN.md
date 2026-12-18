# ChoreLog: plan

What comes next. Done work moves to the [devlog](devlog/README.md). The rules and design decisions of the API and the frontend are in [CLAUDE.md](CLAUDE.md).

## Now

- **Not checked yet:**
  - The focus moves and page titles with a real screen reader (NVDA).
  - The app on a real phone over Wi-Fi. The Windows firewall may block the Vite port 5173.

## Next

- **Decided in the review of 2026-12-11:**
  - Ask for `/auth/me` before the script has loaded (about 0.6 s on Slow 4G).
  - The code-shape refactors C1 to C11 from the review, in one go, with the tests as the check.
- **Register still tells if an email has an account** (409 "That email is already registered."), at 10 new accounts per address in 15 minutes. Login no longer does. Decide if that is fine for a household app.
- **Accounts deleted before 2026-12-16** keep the real name and the old email form in the database. A one-time update would clean them.
- **Look at the limits again** after some real use. Today: at most 100 points for a chore or an option, at most 10 in one log (see Decisions, "Fair limits").
- **Speed pass (FPS and size).** 60 fps at all times is the floor, on scroll, page changes and the log animations; the aim is the screen's refresh rate. Also make the download small. A limit needs proof (a measurement or the docs).
  - Measured 2026-12-11 with `npm run speed` (a phone screen, a 4x slower processor): the scroll and the later logs stay under 17 ms a frame (60 fps). A tab change has up to 3 frames over 17 ms (slowest 18 to 36 ms, Profile the slowest), and the first log 1 to 4 (30 to 36 ms). The download is 98 KB of script and 112 KB of fonts. On Slow 4G the chores show after 3.6 s: the script (to 1.7 s), then `/auth/me` (to 2.3 s), then the 4 data calls (to 3.3 s), which share the line with the fonts.
  - Next, each needs a choice: ask for `/auth/me` before the script has loaded (saves about 0.6 s on Slow 4G, touches the login), or static Shantell Sans weights in place of the variable font (fewer font bytes, a new package). Loading the admin pages later saves only about 5 KB.
- **Look touch-up, what is left** (next, after the current Pull the Lever round):
  - The logo changes with the season (winter, spring, summer, autumn), maybe with a small motion.
  - Check the painted pictures and the points notes on a real iPhone in both modes.
  - Make the UI icons one style (from the picture overview): ×, ⋯, − and + as drawn icons, one line width, one chevron size.
  - Small buttons with a word that an icon says as well get the icon in place of the word (a trash can for Delete, a pencil for Edit), with the word as the accessible name and a tooltip. Edit mode on Chores has them already; still words: Remove and Bring back for options, Bring back for chores, × in the option rows.
- **One Chores page, then a Statistics tab** (decided 2026-12-18). Step 1 and step 2 (the Stats tab) are done (see the devlog). Open:
  - Dish groups (pasta, soup, takeaway, ...) once the list of dishes grows; decide after some real use.
  - If Profile feels empty after Stats, fold it into Stats as a "Me" filter (3 tabs). Decide after some real use.
  - Later: a calendar of gym days, a year-in-review card.
- **Load our own chore list on a real server**, when the app is deployed: `npm run load-chores -- <email> home` (`HOME_CHORES` in `backend/data/choreLists.js`).
- **From the review of 2026-12-10, not decided yet:** a "Delete account" link on /start for a person with no household; a README picture of 3 pages with real names; a short glossary (group = household, task = chore, completion = log).
- **Ideas:**
  - The household's own pets on the Chores page: the household picks them in its settings (cat, dog, fish, several, or none), because a category name cannot tell which pets a home has. Each pet gets a few painted poses (by day and night). With several pets, one pet a day in turn, so the picture stays calm. The prints by a pet category heading stay, and follow the pet: cat paws, dog paws, and something that fits a pet with no paws (fish). With no pet: the broom and dustpan (art-source `no-pet-options.png`, 2nd). Keep the robot vacuum (1st) as a pick of its own in the same setting, for a home that has one: it needs cleaning too.
  - Skeleton loaders: while a page loads, show its shape in grey blocks, so nothing jumps when the data comes. Where it makes sense: the chores, the points board and the profile. Not for a load so short that it only flashes.
  - Streak prizes, like Duolingo: the profile streak gives a small prize at 5, 10, 20, 50, 100 and 365 days in a row, like a badge and a short celebration. Pick the prizes and where they show before building.
  - Flag unfair points: a member flags a chore's points as unfair, with a note. Admins see the flags, and change the points or answer.
- **Form checks, ideas from the new form rule** (2026-12-09):
  - The browser's own bubble for `required` and `min` comes before the code checks, in other words than the app, and without `aria-invalid`. Pick one: `noValidate` and the app's own messages, or the bubble for every limit.
  - The limits are copied by hand: names (50, 255, 30), points (100), the amount in one log (10), passwords (8 characters, 72 bytes). No form checks the 72-byte password limit. One shared list, or a test that compares them with the API.
- **README GIF**, when the look is final (after the touch-up): the main flow, to replace `docs/screenshot.webp`. Show a log, the weekly total that changes, and Undo. `docs/household.webp` still shows the Household page before the house card: take it again then.
- **Smaller:**
  - **A time limit on the CI jobs:** `timeout-minutes: 10` on `backend` and `frontend`, so a stuck job fails soon instead of running for hours.
  - Password reset ("forgot password"). Needs the app to send emails.
- **Before a deploy:**
  - Replace `sync({ alter: true })` with migrations.
  - Set `CORS_ORIGIN` in the server's `.env` to the frontend's address, if the frontend gets its own host.
  - Set Express `trust proxy` to match the host, so the rate limits count each phone's real address. Without it, every request through a proxy has one address, so the register limit, the login limit per address and the general limit count all users together.
  - Move the token from `localStorage` to an httpOnly cookie, so a script on the page can't read it. Changes the backend auth. A cookie is sent with every request, also one that another site starts, so add CSRF protection in the same change: `SameSite=Strict` or `Lax` on the cookie, and a CSRF token if that is not enough.
  - Hosting: Railway Hobby with its MySQL template, EU West (picked 2026-12-11). Sign Railway's DPA before real people's data goes in.
  - A `JWT_SECRET` of at least 32 random bytes: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.
  - In `docker-compose.yml`, let the API use its own MySQL user with rights only on `DB_NAME`, not `root`.
- **Parked ideas:**
  - Before and after photos on a completion, optional. Needs file upload, image storage, size limits and cleanup on delete.

## Decisions

- **Each tab has one job** (2026-12-18): Chores is to log, Household is the points and the people, Stats is what was done, Profile is you. Why: the same numbers showed in several places, and each row of Stats held too much. So:
  - A row on Stats has only the name, the count, the bar and the change. Who did it and the options are on the page of the chore, one tap away. That page has its own address, so back and a reload work.
  - "All logs" is one page for everyone's logs, with a choice of one person. It took the place of "Last 7 days" on Stats and "Your logs" on Profile: two lists with other rules for the same logs. The Stats tab stays open on it, also from Profile, where the arrow goes back to Profile.
  - Two people on one day are two squares, one on the other, not one square cut in half: each keeps room for its letter, so the color is never the only sign.
  - The page of a chore opens on the period that was picked on Stats, so the numbers match the row that was tapped.
  - Undo and Remove are on the page of a chore too: the same row works the same everywhere.
- **Undo is in the row that was logged** (2026-12-18). It takes the place of "⋯" for 8 seconds, with a ring that shows the time left. Undo in the message at the top covered the Log button of another chore, so a quick tap there took the log back. The message is only text now, and taps go through it. Each row has its own Undo, so two quick logs can each be undone. After a failed undo, the error is in the row and the 8 seconds start again. Undo ignores taps in its first half second, for a double tap on "Log".
- **The "⋯" form opens in the bottom sheet** (2026-12-18), like the options, also for a chore that needs a note. Under the row, it opened behind the tab bar near the bottom of the screen.
- **A person has one color** (2026-12-18), in the points bar, the 10 days, the shares and the logs. It goes by the order of the accounts, not by the points, so it does not change during the week. From 5 people on, two share a color. That stays, because the letters or the name are always with it. Someone who left is grey. The mark is a square, because the round badges on Household mean places.
- **Stats tab** (2026-12-18). Between Household and Profile; its icon is a line chart, because bars would look like the Household podium. "Done lately" notes on top, newest first; the chores done longest ago are in edit mode on Chores, under "Not done in a while". Each note has the option of its last log ("Make dinner: Tacos"). A chore that was never logged has no note. "Show all" is beside the heading, so it stays in place when the list opens. Then how often each chore was done. The change compares with the period before up to the same moment (this week so far with last week up to the same day and time), so the middle of a week is not always "fewer". A chore logged only in the period before shows with 0. The period buttons go from big to small, with Year on Stats only, in one row also on a 320 px phone. A new API route counts in SQL, because a year of logs is too much to load on a phone.
- **A log with an amount of 3 counts as 3 chores done** (2026-12-18), on Stats and on the profile: 3 trash bags are 3 times the work, and the points count them too. So the total says "23 chores done", not "23 logs". Days stay days: a streak needs one log a day. "Your usual" shows and sorts by the amounts, but still needs 2 logs: one log of 3 is not a habit.

- **One Chores page** (2026-12-18). Admins set up the chores in edit mode on Chores, and the Manage tab is gone. The forms open in a sheet (a native `<dialog>`), so the place in the list stays. Archive has no "are you sure": Archived brings it back. Every row has one "Log" button. On a chore with options it opens a sheet: the options in the order they were made, and for a long list "Recent" on top and a search, and "+ Add new" at the end; one tap on an option logs it. Option buttons on the row were tried first: with 45 dishes, the row would be a mess. The word stays "Log", not a "+": "+" reads as "add a chore", and edit mode has "+ Add a chore". Members add options only where the chore allows it, at the chore's points, so members still never set points. The ready-made lists get no Gym and no dishes: "Gym time" (5 points) is our own choice, and the dishes differ per home. So the meal chores start as chores with options, members add options, and no options yet; the first "+ Add new" adds and logs the first dish. Not picked: a first option that turns a chore into one with options (its past logs have no option), or a starter dish per meal.

- **Household page: house card, points, invite code** (2026-12-18). On top a compact house card: the cottage, the household name as the h1 (the tab says "<name> - Household"), the time zone in one line, and a pencil for admins that opens one form for the name and the time zone. Then the "Points" heading with the podium, and the list. Last the invite code (admins): the code large with a round copy button, then "Share invite" and "Make a new code" in one row. The QR code and "Copy the link" are gone (2026-12-18): the phone's share menu sends the link straight to a chat, and the QR code looked heavy. This settles "the h1 says Points, the tab says Household" from the review of 2026-12-10. The Household tab icon stays the podium: a house on a tab bar reads as "home", the main page, and two people read as multiplayer.
- **Profile: stats first, account settings on their own page** (2026-12-18). A gear by your name opens `/profile/settings`: name, email, password, log out, leave and delete. An arrow by its heading goes back to the profile, an icon link like the gear: a page under a tab needs a way back, and the Profile tab also goes there.
- **uuid stays at 11** (2026-12-16): the npm override lifts it to 11.1.1, the first patched version. uuid 12 and newer ship only as ES modules, and Jest 30 cannot load them through Sequelize's `require("uuid")`: every test suite failed. Try again when Jest or Sequelize can load it.
- **Two chores may have the same name** (2026-12-11): no check for it. A block was considered and dropped.

- **A deleted account frees its email** (2026-12-10): the email becomes `deleted-<id>-<random>@deleted.invalid` and the name "Deleted member", so neither is stored any more and the person can register again. The random part is made at the delete, so nobody can take the address first (changed 2026-12-16). The row stays, archived, so the household's logs keep their points, under "Deleted member".

- **Fair limits** (2026-12-10): at most 100 points for a chore or an option, and at most 10 in one log (more: log it again). Why: the points must stay fair. A second option with the same name on one chore is refused, "Push" and " push " too. A second tap on the same chore within 1 second is ignored, so quick taps send one log.
- **Name: ChoreLog** (2026-12-10). Was ChoreSync, the name of the older PHP app. A new app needs its own name. Checked online: no app is called ChoreLog. The databases are `chorelog_dev` and `chorelog_test`; the saved login and theme move from the `choresync.*` keys once (`frontend/index.html`).
- **"Your usual" on the chores page** (2026-12-10): an idea from the older PHP app. Your top 3 chores of the last 30 days, the most done first, each logged at least twice, in a group above the categories while "All" shows. They show in their category too. Loaded once per visit, so a log never moves a row under your finger, and the list waits for it. The profile uses the same rule (`usualChores` in `profile/stats.js`), so the two lists match.
- **Shantell Sans for names too** (2026-12-08): chores, people and the household, like the headings. Atkinson Hyperlegible stays for small details, times, points and forms: it was picked to be easy for kids to read. Tried Shantell everywhere first, then took the middle way. Why Shantell: it looks handwritten, like a note on the fridge.
- **Category buttons that wrap, folded away** (2026-12-08). A row that scrolled sideways came first, then a dropdown. The buttons fit the look best. They fold: a "Category: Kitchen" row with a chevron at the side opens them, so closed they take one line. A pick keeps them open, for a person who looks through several. Called "Category", not "Room": Trash and Errands are not rooms.
- **Painted pictures, not drawings in code** (2026-12-17). Two rounds of SVG drawings missed the feel of the picked mockup: its soft watercolor fill and pencil line do not come out of flat shapes. Painted WebP pictures with a clear background replace the page drawings and the cats. Only the Chores cat has a night picture (it sleeps); the others get a little less light and a soft shadow at night in CSS, which looked right on the dark board, so a second image per page was not needed. While a picture loads, or if it fails, a soft block of the same size keeps its place. No SVG fallback. The podium, the cottage, the paw prints, the grain and the icons stay in code. The chore categories got painted pictures too (2026-12-17), and Household a painted puppy in place of the podium cat. A fridge with a star chart replaced the puppy (2026-12-18): it fits a chore app, and it has no pet, so it fits every household. The paw prints show only by a pet category: by every category they did not fit the theme.
- **Keep the podium, with place colors and matching badges** (2026-12-17). A long name does not fit on a step, so the steps show letters. The same letter badge, in the same color, before each name in the points list explains them. Places: 1st gold, 2nd silver, 3rd bronze; a tie shares the color. The podium stands beside the "Points" heading, and the page picture has the spot at the top alone, so Household has the same shape as the other pages.
- **Paper backgrounds** (changed 2026-12-17). SVG noise keeps both themes small. Every page has the fine grain of Chores on the same board color. The wrinkled paper is gone: its lighting filter does not repeat without seams, so it showed a lighter column on a laptop and a line at 480 px on a phone. Torn paper notes with two pins hold the points on Chores and Household. The note is light in both modes, so it uses the light colors (`.note-colors`).
- **Passwords have at least 8 characters** (2026-12-08), for register and change. Changing the email or the password needs the current password.

- **Tabs: Chores, Household, Stats, Profile, icons only** (2026-12-08, Manage gone and Stats added 2026-12-18). Admins set up the chores in edit mode on Chores: one list for logging and setting up, so the filters and the search serve both. What each page holds: see the Household and Profile decisions of 2026-12-18. Labels did not fit 5 tabs on a 320px phone, so they are for screen readers only. Icons only stays with 4 tabs too (2026-12-18): it looks cleaner.
- **Starter chores** (2026-12-08): a new household can start with 18 common chores, by a tick box that is on by default. Households that exist keep their chores, Demo Household too.
- **Our own chore list** (2026-12-08): `HOME_CHORES` is the list of the older PHP app (78 chores) cleaned up to 54, in 9 categories with short names and Other. A chore done every day stays one tap; rare steps of the same job are one chore with options. The priority says how much a chore matters (high: the cats' food and water, bins on pickup day). Choices in it: "Gym time compensation" is "Gym time" (5 points), both cat food refills and both sand chores stay, "Fix or install something" is 3 points and "Make dinner" 2. "Clean the toilet" was missing and is added.
- **Profile stats are worked out in the browser** (2026-12-08) from `GET /completions` (all of the household's logs) and the points per period. Add a backend route for them if a big household makes the page slow.

- **A tab bar at the bottom, and no text links** (2026-12-08). Pages in a household are reached from the bar (see the tabs decision above), not from "Back to..." links. Actions are buttons.

- **One tap logs a simple chore** (2026-12-08). A tap anywhere on a simple chore's row logs 1, now. The "⋯" button next to it opens a sheet for an amount, an earlier time or a note. A chore with options or a required note has no default, so a tap opens its sheet. Undo is the safety net for a stray tap, in the row after a log and on "All logs".
- **The admin page comes before points** (2026-12-08). Nobody can add chores in the app until it exists.

- **The frontend comes before more backend features.** The app has a real user (a rebuild of our household's older PHP chore app), so a working frontend has the most value. The backend gets only what the frontend needs to start.
- **Households: own accounts, household optional** (2026-12-08). Simpler than one-person groups that were deleted on join, and that design had a race that could delete a user. Not the Netflix model (one login, profiles inside): each person has their own login on their own phone.
- **Owner, admins, members** (2026-12-08). Everyone equal was the first idea, but a parent with a kid needs control. One owner who can't be removed or demoted, and only the owner gives the admin role, so admins can't demote each other and a household never loses its owner. Details in `CLAUDE.md`.
- **Frontend stack: Vite, React, React Router, Tailwind, plain JavaScript and `fetch`** (2026-12-08). The plain tools are enough for an app of this size. No React Query or axios until plain `fetch` hurts.
- **Invite codes come with the rebuild.** Joining by group id lets anyone in.
- **Times are stored in UTC; a day is the household's day** (2026-12-08). The phone sends exact moments with a time zone. "This week" and "this month" start in the household's time zone, so a member who travels sees the same scoreboard. The undo window is 24 hours, not "the same day", so it needs no time zone.
- **Left as it is:** no time limit on database queries.
- **`npm audit` shows 2 moderate** (`uuid` inside `sequelize`). The offered fix installs Sequelize 3, which breaks the app. Check again when Sequelize has a new release.
- **No license on purpose.** People can read the code, but not reuse it.
