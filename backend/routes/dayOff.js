const express = require('express')
const router = express.Router()
const { listDaysOff, addDaysOff, changeDaysOff, removeDaysOff } = require('../controllers/dayOff')
const { verifyToken, requireHousehold } = require('../middleware/auth')
const checkId = require('../middleware/checkId')

router.use(verifyToken, requireHousehold)
router.param('id', checkId)

router.get('/', listDaysOff)
router.post('/', addDaysOff)
router.patch('/:id', changeDaysOff)
router.delete('/:id', removeDaysOff)

module.exports = router
