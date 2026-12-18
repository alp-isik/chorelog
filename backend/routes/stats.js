const express = require('express')
const router = express.Router()
const { getStats } = require('../controllers/stats')
const { verifyToken, requireGroup } = require('../middleware/auth')

router.use(verifyToken, requireGroup)

router.get('/', getStats)

module.exports = router
