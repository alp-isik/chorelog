const express = require('express')
const router = express.Router()
const {
  getHousehold,
  createHousehold,
  updateHousehold,
  renewInviteCode,
  getInvite,
  joinHousehold,
  pickColor,
  leaveHousehold,
  removeMember,
  setRole,
  makeOwner,
  getPoints,
  getStreaks,
  getWinners,
  getTopChores,
} = require('../controllers/household')
const {
  verifyToken,
  readLogin,
  requireHousehold,
  requireAdmin,
  requireOwner,
  refuseTrial,
} = require('../middleware/auth')
const checkId = require('../middleware/checkId')
const { inviteLimit, joinLimit } = require('../middleware/rateLimits')

// The one route here without a login.
router.get('/invite/:code', inviteLimit, readLogin, getInvite)

router.use(verifyToken)
router.param('id', checkId)

// For someone who is not in a household yet. A join can also leave the one they are in.
router.post('/', createHousehold)
router.post('/join', joinLimit, joinHousehold)

// Every route below needs a household.
router.use(requireHousehold)

router.get('/', getHousehold)
router.patch('/', requireAdmin, updateHousehold)
router.get('/points', getPoints)
router.get('/streaks', getStreaks)
router.get('/winners', getWinners)
router.patch('/my-color', pickColor)
router.post('/leave', refuseTrial, leaveHousehold)
router.post('/invite-code', requireAdmin, refuseTrial, renewInviteCode)

router.get('/members/:id/top-chores', getTopChores)
router.delete('/members/:id', requireAdmin, removeMember)
router.patch('/members/:id/role', requireOwner, setRole)
router.post('/members/:id/make-owner', requireOwner, makeOwner)

module.exports = router
