const accountService = require('../services/account')
const trialService = require('../services/trial')
const { setLoginCookie, clearLoginCookie } = require('../utils/loginCookie')

function userSummary(user) {
  return { id: user.id, username: user.username, role: user.role, groupId: user.groupId ?? null }
}

// POST /api/auth/register
// The next step is to create a household (POST /api/group) or to join one with a code
// (POST /api/group/join).
async function register(req, res) {
  const { token, user } = await accountService.register(req.body)

  setLoginCookie(req, res, token)
  res.status(201).json({ user: userSummary(user) })
}

// POST /api/auth/trial
// A household with invented people for one visitor, and the login of one of them.
async function startTrial(req, res) {
  const { token, user } = await trialService.createTrial(req.body)

  setLoginCookie(req, res, token)
  res.status(201).json({ user: userSummary(user) })
}

// POST /api/auth/login
async function login(req, res) {
  const { token, user } = await accountService.login(req.body)

  setLoginCookie(req, res, token)
  res.json({ user: userSummary(user) })
}

// POST /api/auth/logout
// Logs out this phone. Needs no login, so it also takes away a cookie that is too old.
async function logout(req, res) {
  clearLoginCookie(req, res)

  res.status(204).end()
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
// Logs out every other phone. This one gets a new cookie.
async function changePassword(req, res) {
  const token = await accountService.changePassword(req.user, req.body)

  setLoginCookie(req, res, token)
  res.json({ message: 'Password changed.' })
}

// POST /api/auth/logout-everywhere
// Logs out this phone too, so it gets no new cookie.
async function logoutEverywhere(req, res) {
  await accountService.logoutEverywhere(req.user)

  clearLoginCookie(req, res)
  res.status(204).end()
}

// PATCH /api/auth/email
async function changeEmail(req, res) {
  const email = await accountService.changeEmail(req.user, req.body)

  res.json({ email })
}

// DELETE /api/auth/me
async function deleteMe(req, res) {
  await accountService.deleteAccount(req.user, req.body)

  clearLoginCookie(req, res)
  res.status(204).end()
}

module.exports = {
  register,
  startTrial,
  login,
  logout,
  getMe,
  updateMe,
  changePassword,
  logoutEverywhere,
  changeEmail,
  deleteMe,
}
