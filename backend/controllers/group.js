const groupService = require("../services/group");
const { generateToken } = require("../utils/token");

function userSummary(user) {
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    groupId: user.groupId,
  };
}

// PATCH /api/auth/me/leave-group
async function leaveGroup(req, res) {
  const { user, group } = await groupService.leaveGroup(req.user);

  res.json({
    message: "You have left your group and now have your own.",
    token: generateToken(user), // groupId/role changed, must reissue
    user: userSummary(user),
    group: { id: group.id, name: group.name },
  });
}

// PATCH /api/auth/me/join-group
async function joinGroup(req, res) {
  const { user, group } = await groupService.joinGroup(
    req.user,
    req.body.groupId,
  );

  res.json({
    message: `You have joined ${group.name}.`,
    token: generateToken(user),
    user: userSummary(user),
    group: { id: group.id, name: group.name },
  });
}

// PATCH /api/users/:id/remove-from-group
// Admin only.
async function removeFromGroup(req, res) {
  const { user, group } = await groupService.removeFromGroup(
    req.user,
    req.params.id,
  );

  res.json({
    message: `${user.username} has been removed and now has their own group.`,
    user: userSummary(user),
    newGroup: { id: group.id, name: group.name },
  });
}

// PATCH /api/users/:id/role
// Admin only.
async function updateRole(req, res) {
  const user = await groupService.updateRole(
    req.user,
    req.params.id,
    req.body.role,
  );

  res.json({
    user: { id: user.id, username: user.username, role: user.role },
  });
}

module.exports = { leaveGroup, joinGroup, removeFromGroup, updateRole };
