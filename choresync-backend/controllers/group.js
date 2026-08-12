const { Op } = require("sequelize");
const { User, Group } = require("../models");
const { generateToken, handleAuthError } = require("./auth");

async function countGroupMembers(groupId) {
  return User.count({ where: { groupId, isActive: true } });
}

// Spins a user off into their own brand new solo group, making them its
// admin. Used by both leaveGroup (self-service) and removeFromGroup
// (admin-triggered) — same mechanical action, different trigger.
async function spinOffSoloGroup(user) {
  const newGroup = await Group.create({ name: `${user.username}'s Group` });
  user.groupId = newGroup.id;
  user.role = "admin";
  await user.save();
  return newGroup;
}

// PATCH /api/auth/me/leave-group
async function leaveGroup(req, res) {
  try {
    const memberCount = await countGroupMembers(req.user.groupId);

    if (memberCount <= 1) {
      return res.status(400).json({
        error:
          "You are already the only member of your group — nothing to leave.",
      });
    }

    if (req.user.role === "admin") {
      const otherAdminCount = await User.count({
        where: {
          groupId: req.user.groupId,
          role: "admin",
          isActive: true,
          id: { [Op.ne]: req.user.id },
        },
      });

      if (otherAdminCount === 0) {
        return res.status(400).json({
          error:
            "You are the only admin. Promote another member to admin before leaving, or remove them individually.",
        });
      }
    }

    const user = await User.findByPk(req.user.id);
    const newGroup = await spinOffSoloGroup(user);
    const token = generateToken(user); // groupId/role changed, must reissue

    res.json({
      message: "You have left your group and now have your own.",
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        groupId: user.groupId,
      },
      group: { id: newGroup.id, name: newGroup.name },
    });
  } catch (error) {
    handleAuthError(error, res);
  }
}

// PATCH /api/auth/me/join-group
async function joinGroup(req, res) {
  try {
    const { groupId } = req.body;

    if (!groupId) {
      return res.status(400).json({ error: "groupId is required." });
    }

    const memberCount = await countGroupMembers(req.user.groupId);
    if (memberCount > 1) {
      return res.status(400).json({
        error: "You must leave your current group before joining another.",
      });
    }

    const targetGroup = await Group.findByPk(groupId);
    if (!targetGroup) {
      return res.status(404).json({ error: "Group not found." });
    }

    const user = await User.findByPk(req.user.id);
    user.groupId = targetGroup.id;
    user.role = "member";
    await user.save();

    const token = generateToken(user);

    res.json({
      message: `You have joined ${targetGroup.name}.`,
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        groupId: user.groupId,
      },
      group: { id: targetGroup.id, name: targetGroup.name },
    });
  } catch (error) {
    handleAuthError(error, res);
  }
}

// PATCH /api/users/:id/remove-from-group
async function removeFromGroup(req, res) {
  try {
    const targetId = parseInt(req.params.id);

    if (targetId === req.user.id) {
      return res.status(400).json({
        error:
          "You cannot remove yourself from the group this way — use leave-group instead.",
      });
    }

    const targetUser = await User.findOne({
      where: { id: targetId, groupId: req.user.groupId },
    });
    if (!targetUser) {
      return res.status(404).json({ error: "User not found in your group." });
    }

    const newGroup = await spinOffSoloGroup(targetUser);

    res.json({
      message: `${targetUser.username} has been removed and now has their own group.`,
      user: {
        id: targetUser.id,
        username: targetUser.username,
        role: targetUser.role,
        groupId: targetUser.groupId,
      },
      newGroup: { id: newGroup.id, name: newGroup.name },
    });
  } catch (error) {
    handleAuthError(error, res);
  }
}

// PATCH /api/users/:id/role
async function updateRole(req, res) {
  try {
    const targetId = parseInt(req.params.id);
    const { role } = req.body;

    if (!["admin", "member"].includes(role)) {
      return res
        .status(400)
        .json({ error: "Role must be 'admin' or 'member'." });
    }

    if (targetId === req.user.id) {
      return res
        .status(400)
        .json({ error: "You cannot change your own role." });
    }

    const targetUser = await User.findOne({
      where: { id: targetId, groupId: req.user.groupId },
    });
    if (!targetUser) {
      return res.status(404).json({ error: "User not found in your group." });
    }

    targetUser.role = role;
    await targetUser.save();

    res.json({
      user: {
        id: targetUser.id,
        username: targetUser.username,
        role: targetUser.role,
      },
    });
  } catch (error) {
    handleAuthError(error, res);
  }
}

module.exports = { leaveGroup, joinGroup, removeFromGroup, updateRole };
