const accountService = require('../services/account')
const passwordReset = require('../services/passwordReset')
const trialService = require('../services/trial')
const { setLoginCookie, clearLoginCookie } = require('../utils/loginCookie')

function userSummary(user) {
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    householdId: user.householdId ?? null,
  }
}

// POST /api/auth/register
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

// POST /api/auth/keep-trial
// The visitor of a trial makes an account and keeps the household. This phone gets a new cookie.
async function keepTrial(req, res) {
  const { token, user } = await trialService.keepTrial(req.user, req.body)

  setLoginCookie(req, res, token)
  res.json({ user: userSummary(user) })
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

// POST /api/auth/forgot-password
// Answers before it looks for the account. So neither the words nor the time say if there is one.
function forgotPassword(req, res) {
  const { email } = req.body
  passwordReset.checkRequest(email)

  res.status(202).json({ message: 'If this email has an account, a link is on its way.' })

  passwordReset.sendResetLink(email).catch((error) => {
    // Not the text of the error: the one of a mail server can hold the email.
    console.error('Could not send a link for a new password:', error.code ?? error.name)
  })
}

// POST /api/auth/reset-link
// Does this link still work? The app asks before the person types a password. A POST, as the
// address of a GET lands in logs.
async function checkResetLink(req, res) {
  await passwordReset.findByLink(req.body.token)

  res.status(204).end()
}

// POST /api/auth/reset-password
// Logs out every phone. This one gets a new cookie.
async function resetPassword(req, res) {
  const { token, user } = await passwordReset.resetPassword(req.body)

  setLoginCookie(req, res, token)
  res.json({ user: userSummary(user) })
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
  keepTrial,
  login,
  logout,
  getMe,
  updateMe,
  changePassword,
  forgotPassword,
  checkResetLink,
  resetPassword,
  logoutEverywhere,
  changeEmail,
  deleteMe,
}
