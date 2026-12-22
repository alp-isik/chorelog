const accountService = require('../services/account')

function userSummary(user) {
  return { id: user.id, username: user.username, role: user.role, groupId: user.groupId ?? null }
}

// POST /api/auth/register
// The next step is to create a household (POST /api/group) or to join one with a code
// (POST /api/group/join).
async function register(req, res) {
  const { token, user } = await accountService.register(req.body)

  res.status(201).json({ token, user: userSummary(user) })
}

// POST /api/auth/login
async function login(req, res) {
  const { token, user } = await accountService.login(req.body)

  res.json({ token, user: userSummary(user) })
}

// GET /api/auth/me
async function getMe(req, res) {
  const user = await accountService.getAccount(req.user.id)

  res.json({ user })
}

// PATCH /api/auth/me
async function updateMe(req, res) {
  const user = await accountService.changeUsername(req.user, req.body.username)

  res.json({ user: userSummary(user) })
}

// PATCH /api/auth/password
// Logs out every other phone. This one gets a new token.
async function changePassword(req, res) {
  const token = await accountService.changePassword(req.user, req.body)

  res.json({ message: 'Password changed.', token })
}

// POST /api/auth/logout-everywhere
// Logs out this phone too, so no new token is sent back.
async function logoutEverywhere(req, res) {
  await accountService.logoutEverywhere(req.user)

  res.status(204).end()
}

// PATCH /api/auth/email
async function changeEmail(req, res) {
  const email = await accountService.changeEmail(req.user, req.body)

  res.json({ email })
}

// DELETE /api/auth/me
async function deleteMe(req, res) {
  await accountService.deleteAccount(req.user, req.body.currentPassword)

  res.status(204).end()
}

module.exports = {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
  logoutEverywhere,
  changeEmail,
  deleteMe,
}
