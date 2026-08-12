const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { User, Group } = require("../models");

function generateToken(user) {
  return jwt.sign(
    { id: user.id, groupId: user.groupId, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN },
  );
}

function handleAuthError(error, res) {
  if (error.name === "SequelizeUniqueConstraintError") {
    res.status(409).json({ error: error.message });
    return;
  }

  if (error.name === "SequelizeValidationError") {
    res.status(400).json({ error: error.message });
    return;
  }

  res.status(500).json({ error: error.message });
}

// POST /api/auth/register-group
async function registerGroup(req, res) {
  try {
    const { groupName, username, email, password } = req.body;

    if (!groupName || !username || !email || !password) {
      return res.status(400).json({ error: "Missing required fields." });
    }

    const group = await Group.create({ name: groupName });
    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      username,
      email,
      passwordHash,
      role: "admin",
      groupId: group.id,
    });

    const token = generateToken(user);

    res.status(201).json({
      token,
      user: { id: user.id, username, role: user.role },
      group: { id: group.id, name: group.name },
    });
  } catch (error) {
    handleAuthError(error, res);
  }
}

// POST /api/auth/register
async function register(req, res) {
  try {
    const { groupId, username, email, password } = req.body;

    if (!groupId || !username || !email || !password) {
      return res.status(400).json({ error: "Missing required fields." });
    }

    const group = await Group.findByPk(groupId);
    if (!group) {
      return res.status(404).json({ error: "Group not found." });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      username,
      email,
      passwordHash,
      role: "member",
      groupId: group.id,
    });

    const token = generateToken(user);

    res.status(201).json({
      token,
      user: { id: user.id, username, role: user.role },
      group: { id: group.id, name: group.name },
    });
  } catch (error) {
    handleAuthError(error, res);
  }
}

// POST /api/auth/login
async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required." });
    }

    const user = await User.findOne({ where: { email } });

    if (!user || !user.isActive) {
      return res.status(401).json({ error: "Invalid credentials." });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatches) {
      return res.status(401).json({ error: "Invalid credentials." });
    }

    const token = generateToken(user);

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        groupId: user.groupId,
      },
    });
  } catch (error) {
    handleAuthError(error, res);
  }
}

// GET /api/auth/me
async function getMe(req, res) {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: ["id", "username", "email", "role", "groupId"],
      include: [{ model: Group, as: "group", attributes: ["id", "name"] }],
    });

    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    res.json({ user });
  } catch (error) {
    handleAuthError(error, res);
  }
}

// PATCH /api/auth/me
async function updateMe(req, res) {
  try {
    const { username } = req.body;

    if (!username) {
      return res.status(400).json({ error: "Username is required." });
    }

    const user = await User.findByPk(req.user.id);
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
  } catch (error) {
    handleAuthError(error, res);
  }
}

module.exports = {
  generateToken,
  handleAuthError,
  registerGroup,
  register,
  login,
  getMe,
  updateMe,
};
