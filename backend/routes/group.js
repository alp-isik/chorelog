const express = require('express')
const router = express.Router()
const {
  getGroup,
  createGroup,
  updateGroup,
  renewInviteCode,
  getInvite,
  joinGroup,
  pickColor,
  leaveGroup,
  removeMember,
  setRole,
  makeOwner,
  getPoints,
  getStreaks,
  getWinners,
  getTopChores,
} = require('../controllers/group')
const {
  verifyToken,
  readLogin,
  requireGroup,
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
router.post('/', createGroup)
router.post('/join', joinLimit, joinGroup)

// Every route below needs a household.
router.use(requireGroup)

router.get('/', getGroup)
router.patch('/', requireAdmin, updateGroup)
router.get('/points', getPoints)
router.get('/streaks', getStreaks)
router.get('/winners', getWinners)
router.patch('/my-color', pickColor)
router.post('/leave', refuseTrial, leaveGroup)
router.post('/invite-code', requireAdmin, refuseTrial, renewInviteCode)

router.get('/members/:id/top-chores', getTopChores)
router.delete('/members/:id', requireAdmin, removeMember)
router.patch('/members/:id/role', requireOwner, setRole)
router.post('/members/:id/make-owner', requireOwner, makeOwner)

module.exports = router
