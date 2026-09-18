const bcrypt = require("bcryptjs");
const { sequelize, User, Group } = require("../models");
const {
  generateToken,
  handleAuthError,
  createSoloGroup,
} = require("./authHelpers");

// POST /api/auth/register
// Creates a new account and a fresh solo group for it. Joining an
// existing group is a separate step, done afterward via joinGroup.
async function register(req, res) {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ error: "Missing required fields." });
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

    const token = generateToken(user);

    res.status(201).json({
      token,
      user: { id: user.id, username: user.username, role: user.role },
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
  } catch (error) {
    handleAuthError(error, res);
  }
}

module.exports = { register, login, getMe, updateMe };
