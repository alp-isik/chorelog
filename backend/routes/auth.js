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
  signupLimit,
  trialLimit,
} = require('../middleware/rateLimits')

router.post('/register', signupLimit, register)
router.post('/trial', trialLimit, startTrial)
// The limit per email comes first: a try it blocks never reaches the
// address limit, so one locked account does not use up the household's tries.
router.post('/login', loginLimit, loginAddressLimit, login)
router.post('/logout', logout)
router.get('/me', verifyToken, getMe)
router.patch('/me', verifyToken, updateMe)
router.patch('/password', verifyToken, refuseTrial, passwordLimit, changePassword)
router.post('/logout-everywhere', verifyToken, logoutEverywhere)
router.patch('/email', verifyToken, refuseTrial, emailLimit, changeEmail)
router.delete('/me', verifyToken, refuseTrial, deleteLimit, deleteMe)

module.exports = router
