const express = require('express')
const router = express.Router()
const {
  register,
  login,
  logout,
  getMe,
  updateMe,
  changePassword,
  logoutEverywhere,
  changeEmail,
  deleteMe,
} = require('../controllers/auth')
const { verifyToken } = require('../middleware/auth')
const {
  loginLimit,
  loginAddressLimit,
  passwordLimit,
  emailLimit,
  deleteLimit,
  signupLimit,
} = require('../middleware/rateLimits')

router.post('/register', signupLimit, register)
// The limit per email comes first: a try it blocks never reaches the
// address limit, so one locked account does not use up the household's tries.
router.post('/login', loginLimit, loginAddressLimit, login)
router.post('/logout', logout)
router.get('/me', verifyToken, getMe)
router.patch('/me', verifyToken, updateMe)
router.patch('/password', verifyToken, passwordLimit, changePassword)
router.post('/logout-everywhere', verifyToken, logoutEverywhere)
router.patch('/email', verifyToken, emailLimit, changeEmail)
router.delete('/me', verifyToken, deleteLimit, deleteMe)

module.exports = router
