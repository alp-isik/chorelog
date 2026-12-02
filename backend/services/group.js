const { sequelize, User, Group } = require("../models");
const AppError = require("../utils/AppError");
const { parseId } = require("../utils/wholeNumber");

function countGroupMembers(groupId) {
  return User.count({ where: { groupId, isActive: true } });
}

// Gives the user a new one-person group and makes them its admin.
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

// The checks and the move happen in one transaction that locks the rows of
// the group's members. Two admins who leave at the same time are then
// handled one after the other: the second one sees that the first has
// gone, so the group never ends up with members but no admin.
async function leaveGroup(currentUser) {
  return sequelize.transaction(async (t) => {
    const members = await User.findAll({
      where: { groupId: currentUser.groupId, isActive: true },
      lock: true, // SELECT ... FOR UPDATE: other transactions wait for these rows
      transaction: t,
    });

    // Read the user again under the lock. Another request may have moved them.
    const user = members.find((member) => member.id === currentUser.id);
    if (!user) {
      throw new AppError(400, "You are no longer in this group.");
    }

    if (members.length <= 1) {
      throw new AppError(
        400,
        "You are already the only member of your group — nothing to leave.",
      );
    }

    if (user.role === "admin") {
      const otherAdmins = members.filter(
        (member) => member.role === "admin" && member.id !== user.id,
      );

      if (otherAdmins.length === 0) {
        throw new AppError(
          400,
          "You are the only admin. Promote another member to admin before leaving, or remove them individually.",
        );
      }
    }

    const group = await createSoloGroup(user, t);

    return { user, group };
  });
}

async function joinGroup(currentUser, groupId) {
  if (!groupId) {
    throw new AppError(400, "groupId is required.");
  }

  const targetId = parseId(groupId);

  if (targetId === currentUser.groupId) {
    throw new AppError(400, "You are already in this group.");
  }

  const memberCount = await countGroupMembers(currentUser.groupId);
  if (memberCount > 1) {
    throw new AppError(
      400,
      "You must leave your current group before joining another.",
    );
  }

  const group = await Group.findByPk(targetId);
  if (!group) {
    throw new AppError(404, "Group not found.");
  }

  const user = await User.findByPk(currentUser.id);
  const oldGroupId = user.groupId;

  await sequelize.transaction(async (t) => {
    user.groupId = group.id;
    user.role = "member";
    await user.save({ transaction: t });

    // The one-person group left behind is deleted, together with its
    // tasks, categories and completions. Skipped if anyone still belongs to it.
    const remaining = await User.count({
      where: { groupId: oldGroupId },
      transaction: t,
    });
    if (remaining === 0) {
      await Group.destroy({ where: { id: oldGroupId }, transaction: t });
    }
  });

  return { user, group };
}

async function removeFromGroup(currentUser, targetUserId) {
  const targetId = parseId(targetUserId);

  if (targetId === currentUser.id) {
    throw new AppError(
      400,
      "You cannot remove yourself from the group this way — use leave-group instead.",
    );
  }

  const user = await User.findOne({
    where: { id: targetId, groupId: currentUser.groupId },
  });
  if (!user) {
    throw new AppError(404, "User not found in your group.");
  }

  const group = await sequelize.transaction((t) => createSoloGroup(user, t));

  return { user, group };
}

async function updateRole(currentUser, targetUserId, role) {
  const targetId = parseId(targetUserId);

  if (!["admin", "member"].includes(role)) {
    throw new AppError(400, "Role must be 'admin' or 'member'.");
  }

  if (targetId === currentUser.id) {
    throw new AppError(400, "You cannot change your own role.");
  }

  const user = await User.findOne({
    where: { id: targetId, groupId: currentUser.groupId },
  });
  if (!user) {
    throw new AppError(404, "User not found in your group.");
  }

  user.role = role;
  await user.save();

  return user;
}

module.exports = {
  createSoloGroup,
  leaveGroup,
  joinGroup,
  removeFromGroup,
  updateRole,
};
