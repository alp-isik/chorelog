const express = require('express')
const router = express.Router()
const { getStats, getChoreStats, getChart } = require('../controllers/stats')
const { verifyToken, requireGroup } = require('../middleware/auth')
const checkId = require('../middleware/checkId')

router.use(verifyToken, requireGroup)
router.param('taskId', checkId)

router.get('/', getStats)
router.get('/chart', getChart)
router.get('/chores/:taskId', getChoreStats)

module.exports = router
