const express = require('express')
const router = express.Router()
const {
  listRecentLogs,
  listLogsPage,
  changeLog,
  deleteLog,
  deleteLogs,
} = require('../controllers/log')
const { verifyToken, requireHousehold } = require('../middleware/auth')
const checkId = require('../middleware/checkId')

router.use(verifyToken, requireHousehold)
router.param('id', checkId)

router.get('/', listRecentLogs)
router.get('/page', listLogsPage)
router.post('/remove', deleteLogs)
router.patch('/:id', changeLog)
router.delete('/:id', deleteLog)

module.exports = router
