const express = require('express')
const router = express.Router()
const { listRooms, saveRooms, getLastLogs, getRoomStats } = require('../controllers/room')
const { verifyToken, requireHousehold, requireAdmin } = require('../middleware/auth')
const checkId = require('../middleware/checkId')

router.use(verifyToken, requireHousehold)
router.param('id', checkId)

router.get('/', listRooms)
router.put('/', requireAdmin, saveRooms)
router.get('/stats', getLastLogs)
router.get('/:id/stats', getRoomStats)

module.exports = router
