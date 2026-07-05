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

// POST /api/auth/register-group
// Creates a brand new Group and makes this user its first admin.
async function registerGroup(req, res) {
  try {
    const { groupName, firstName, lastName, username, email, password } =
      req.body;

    if (
      !groupName ||
      !firstName ||
      !lastName ||
      !username ||
      !email ||
      !password
    ) {
      return res.status(400).json({ error: "Missing required fields." });
    }

    const group = await Group.create({ name: groupName });

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      firstName,
      lastName,
      username,
      email,
      passwordHash,
      role: "admin", // first person in a new group is always admin
      groupId: group.id,
    });

    const token = generateToken(user);

    res.status(201).json({
      token,
      user: { id: user.id, firstName, lastName, username, role: user.role },
      group: { id: group.id, name: group.name },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

// POST /api/auth/register
// Joins an existing group by groupId. Defaults to role 'member'.
async function register(req, res) {
  try {
    const { groupId, firstName, lastName, username, email, password } =
      req.body;

    if (
      !groupId ||
      !firstName ||
      !lastName ||
      !username ||
      !email ||
      !password
    ) {
      return res.status(400).json({ error: "Missing required fields." });
    }

    const group = await Group.findByPk(groupId);
    if (!group) {
      return res.status(404).json({ error: "Group not found." });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      firstName,
      lastName,
      username,
      email,
      passwordHash,
      role: "member",
      groupId: group.id,
    });

    const token = generateToken(user);

    res.status(201).json({
      token,
      user: { id: user.id, firstName, lastName, username, role: user.role },
      group: { id: group.id, name: group.name },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

// POST /api/auth/login
async function login(req, res) {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: "Username and password required." });
    }

    const user = await User.findOne({ where: { username } });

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
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        role: user.role,
        groupId: user.groupId,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

// GET /api/auth/me
// Returns fresh, live user info based on the token's id — never stale,
// since it hits the database instead of trusting whatever's baked into the token.
async function getMe(req, res) {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: [
        "id",
        "firstName",
        "lastName",
        "username",
        "email",
        "role",
        "groupId",
      ],
      include: [{ model: Group, as: "group", attributes: ["id", "name"] }],
    });

    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    res.json({ user });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

module.exports = { registerGroup, register, login, getMe };
