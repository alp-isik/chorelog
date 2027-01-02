const express = require('express')
const router = express.Router()
const { getStats, getChoreStats, getChart } = require('../controllers/stats')
const { verifyToken, requireHousehold } = require('../middleware/auth')
const checkId = require('../middleware/checkId')

router.use(verifyToken, requireHousehold)
router.param('choreId', checkId)

router.get('/', getStats)
router.get('/chart', getChart)
router.get('/chores/:choreId', getChoreStats)

module.exports = router
