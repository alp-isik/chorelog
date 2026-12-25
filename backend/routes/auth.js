const express = require('express')
const router = express.Router()
const {
  register,
  startTrial,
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
} = require('../controllers/auth')
const { verifyToken, refuseTrial } = require('../middleware/auth')
const {
  loginLimit,
  loginAddressLimit,
  passwordLimit,
  emailLimit,
  deleteLimit,
  resetMailAddressLimit,
  resetMailLimit,
  resetLinkLimit,
  signupLimit,
  trialLimit,
} = require('../middleware/rateLimits')

router.post('/register', signupLimit, register)
router.post('/trial', trialLimit, startTrial)
// The limit per email comes first: a try it blocks never reaches the
// address limit, so one locked account does not use up the household's tries.
router.post('/login', loginLimit, loginAddressLimit, login)
// The limit per address comes first: over it, an address can't use up the 3 mails of someone else.
router.post('/forgot-password', resetMailAddressLimit, resetMailLimit, forgotPassword)
router.post('/reset-link', resetLinkLimit, checkResetLink)
router.post('/reset-password', resetLinkLimit, resetPassword)
router.post('/logout', logout)
router.get('/me', verifyToken, getMe)
router.patch('/me', verifyToken, updateMe)
router.patch('/password', verifyToken, refuseTrial, passwordLimit, changePassword)
router.post('/logout-everywhere', verifyToken, logoutEverywhere)
router.patch('/email', verifyToken, refuseTrial, emailLimit, changeEmail)
router.delete('/me', verifyToken, refuseTrial, deleteLimit, deleteMe)

module.exports = router
