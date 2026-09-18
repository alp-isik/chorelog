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

async function countGroupMembers(groupId) {
  return User.count({ where: { groupId, isActive: true } });
}

// Pass a transaction when this runs alongside other writes that must
// succeed or fail together.
async function createSoloGroup(user, transaction) {
  const newGroup = await Group.create(
    { name: `${user.username}'s Group` },
    { transaction },
  );
  user.groupId = newGroup.id;
  user.role = "admin"; // the person who creates a new group is always its admin
  await user.save({ transaction });
  return newGroup;
}

module.exports = {
  generateToken,
  handleAuthError,
  countGroupMembers,
  createSoloGroup,
};
