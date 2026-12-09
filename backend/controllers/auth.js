const bcrypt = require("bcryptjs");
const { sequelize, User, Group } = require("../models");
const { generateToken } = require("../utils/token");
const AppError = require("../utils/AppError");

const MIN_PASSWORD = 8;
// bcrypt reads only the first 72 bytes. A longer password would match
// every password that starts with the same 72 bytes.
const MAX_PASSWORD_BYTES = 72;

// The problem with a new password, or null if it is fine.
function passwordProblem(password) {
  if (typeof password !== "string" || password.length < MIN_PASSWORD) {
    return `The password needs at least ${MIN_PASSWORD} characters.`;
  }
  if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
    return "The password is too long. The limit is 72 bytes, about 72 letters.";
  }
  return null;
}

function userSummary(user) {
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    groupId: user.groupId ?? null,
  };
}

// POST /api/auth/register
// The new account is in no household yet. The next step is to create
// one (POST /api/group) or to join one with a code (POST /api/group/join).
async function register(req, res) {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ error: "Missing required fields." });
  }

  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ error: "Email and password must be text." });
  }

  const problem = passwordProblem(password);
  if (problem) {
    return res.status(400).json({ error: problem });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await User.create({ username, email, passwordHash });

  res.status(201).json({
    token: generateToken(user),
    user: userSummary(user),
  });
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password required." });
  }

  // Text only. An array or an object as email would let one request
  // try the password on several accounts.
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ error: "Email and password must be text." });
  }

  const user = await User.scope("withPassword").findOne({ where: { email } });

  if (!user || !user.isActive) {
    return res.status(401).json({ error: "Invalid credentials." });
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);

  if (!passwordMatches) {
    return res.status(401).json({ error: "Invalid credentials." });
  }

  res.json({
    token: generateToken(user),
    user: userSummary(user),
  });
}

// GET /api/auth/me
async function getMe(req, res) {
  const user = await User.findByPk(req.user.id, {
    attributes: ["id", "username", "email", "role", "groupId"],
    include: [
      { model: Group, as: "group", attributes: ["id", "name", "timeZone"] },
    ],
  });

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  res.json({ user });
}

// PATCH /api/auth/me
async function updateMe(req, res) {
  const { username } = req.body;

  if (!username) {
    return res.status(400).json({ error: "Username is required." });
  }

  const user = await User.findByPk(req.user.id);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  user.username = username;
  await user.save();

  res.json({ user: userSummary(user) });
}

// The user with the password hash, if currentPassword is theirs. A wrong
// password is a 400, not a 401: the app logs out on a 401.
async function userWithPassword(userId, currentPassword) {
  if (typeof currentPassword !== "string" || currentPassword === "") {
    throw new AppError(400, "Your current password is required.");
  }

  const user = await User.scope("withPassword").findByPk(userId);
  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw new AppError(400, "Your current password is wrong.");
  }
  return user;
}

// PATCH /api/auth/password
// Logs out every other phone: tokens made before the change stop working.
// This phone gets a new token, so it stays logged in.
async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;

  const problem = passwordProblem(newPassword);
  if (problem) {
    return res.status(400).json({ error: problem });
  }

  const user = await userWithPassword(req.user.id, currentPassword);
  const passwordHash = await bcrypt.hash(newPassword, 10);

  // The database adds 1, not this code: two changes at once must end at
  // two different versions. The update locks the row until the commit, so
  // the reload reads this change's version, not the other one's.
  await sequelize.transaction(async (transaction) => {
    user.passwordHash = passwordHash;
    await user.save({ transaction });
    await user.increment("tokenVersion", { transaction });
    await user.reload({ transaction });
  });

  res.json({ message: "Password changed.", token: generateToken(user) });
}

// PATCH /api/auth/email
// Needs the current password, so a phone left logged in can't be used to
// take over the account.
async function changeEmail(req, res) {
  const { email, currentPassword } = req.body;

  if (typeof email !== "string" || email.trim() === "") {
    return res.status(400).json({ error: "The new email is required." });
  }

  const user = await userWithPassword(req.user.id, currentPassword);

  // The model checks that it is an email, and the error handler answers
  // 409 when another account has it.
  user.email = email.trim();
  await user.save();

  res.json({ email: user.email });
}

module.exports = {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
  changeEmail,
};
