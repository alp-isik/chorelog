# ChoreSync: plan

What comes next. Done work moves to the [devlog](devlog/README.md). The rules and design decisions of the API are in [backend/CLAUDE.md](backend/CLAUDE.md).

## Now

- **Start the frontend** in `frontend/`, next to `backend/`: Vite + React, and a login page first. After login: create or join a household, then the task list and logging.
  - The frontend sends `completedAt` as a full time with a time zone (the chosen local day and time, made into ISO text).
  - Set the household's `timeZone` from the phone when a household is created: `Intl.DateTimeFormat().resolvedOptions().timeZone`.
  - Ask "Are you sure?" before the owner makes someone an admin: a mistake is easy to undo, but a kid admin can change points until then.

## Next

- **README picture.** Add a screenshot or GIF when the frontend shows something.
- **QR codes** made from the invite code. Belongs in the frontend.
- **Paging or a date filter on `GET /api/completions`.** It returns every completion the group ever logged.
- **Walk Alp through the code**, one file at a time: `models/TaskCompletion.js`, `models/index.js`, `middleware/auth.js`, `app.js` and `server.js`, `utils/AppError.js` with `middleware/errorHandler.js`, then each controller and service.
- **Smaller:**
  - "Delete my account": set `User.isActive` to false. It is checked everywhere, but nothing sets it yet. An owner must hand over the household first, like for leave.
  - Change password, change email, password reset. Register accepts a password of any length: add a minimum.
  - Names: `Task.name` accepts a blank string, and Category and Task names accept a number and keep spaces around the text. One shared model rule (text, trimmed, not blank) for Group, Category and Task names would replace `requireText` in `services/group.js`.
  - `config/mysqlAuth.js` trusts only `localhost`, `127.0.0.1` and `::1`. With Docker Compose the host is a service name like `db`: switch to a `.env` flag then.
  - `updateTask` and the archived list return a task without its category (and `updateTask` without its options), unlike the other task responses.
  - Friendlier validation messages. Today they read like "Validation min on basePoints failed".
- **Before a deploy:**
  - Replace `sync({ alter: true })` with migrations.
  - Limit `cors()` to the frontend's address. Today it allows every origin.
  - Rate limits: a general one on every route, and a much stricter one on login and register (`express-rate-limit`).
  - Hosting: the API needs a server with MySQL. Shelved until the frontend works (see Hosting in `looked-into.md` in `claude-config`).
- **Parked ideas:**
  - Before and after photos on a completion, optional. Needs file upload, image storage, size limits and cleanup on delete.
  - A "not done in a while" view: tasks sorted by their last completion. Needs no new field.

## Decisions

- **The frontend comes before more backend features.** The app has a real user (a rebuild of Markus's PHP chore app), so a working frontend has the most value. The backend gets only what the frontend needs to start.
- **Households: own accounts, household optional** (2026-12-08). Simpler than one-person groups that were deleted on join, and that design had a race that could delete a user. Not the Netflix model (one login, profiles inside): each person has their own login on their own phone.
- **Owner, admins, members** (2026-12-08). Everyone equal was the first idea, but a parent with a kid needs control. One owner who can't be removed or demoted, and only the owner gives the admin role, so admins can't demote each other and a household never loses its owner. Details in `backend/CLAUDE.md`.
- **Invite codes come with the rebuild.** Joining by group id lets anyone in.
- **Times are stored in UTC; a day is the household's day** (2026-12-08). The phone sends exact moments with a time zone. "This week" and "this month" start in the household's time zone, so a member who travels sees the same scoreboard. The undo window is 24 hours, not "the same day", so it needs no time zone.
- **Left as it is:** no time limit on database queries.
- **`npm audit` shows 2 moderate** (`uuid` inside `sequelize`). The offered fix installs Sequelize 3, which breaks the app. Check again when Sequelize has a new release.
- **No license on purpose.** People can read the code, but not reuse it.
