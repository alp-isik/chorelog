const bcrypt = require("bcryptjs");
const { sequelize, User, Group } = require("../models");
const { createSoloGroup } = require("../services/group");
const { generateToken } = require("../utils/token");

// POST /api/auth/register
// Creates a new account and a fresh solo group for it. Joining an
// existing group is a separate step, done afterward via joinGroup.
async function register(req, res) {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ error: "Missing required fields." });
  }

  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ error: "Email and password must be text." });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const { user, group } = await sequelize.transaction(async (t) => {
    const user = await User.create(
      { username, email, passwordHash },
      { transaction: t },
    );
    const group = await createSoloGroup(user, t);
    return { user, group };
  });

  res.status(201).json({
    token: generateToken(user),
    user: { id: user.id, username: user.username, role: user.role },
    group: { id: group.id, name: group.name },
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
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      groupId: user.groupId,
    },
  });
}

// GET /api/auth/me
async function getMe(req, res) {
  const user = await User.findByPk(req.user.id, {
    attributes: ["id", "username", "email", "role", "groupId"],
    include: [{ model: Group, as: "group", attributes: ["id", "name"] }],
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

  res.json({
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      groupId: user.groupId,
    },
  });
}

module.exports = { register, login, getMe, updateMe };
