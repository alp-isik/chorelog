const express = require('express')
const router = express.Router()
const {
  createChore,
  listChores,
  listArchivedChores,
  updateChore,
  updateChores,
  archiveChores,
  archiveChore,
  reactivateChore,
  deleteChore,
} = require('../controllers/chore')
const { addOption, updateOption, deleteOption } = require('../controllers/choreOption')
const { logChore, getSentLog, listLogsForChore } = require('../controllers/log')
const { verifyToken, requireHousehold, requireAdmin } = require('../middleware/auth')
const checkId = require('../middleware/checkId')

router.use(verifyToken, requireHousehold)
router.param('id', checkId)
router.param('optionId', checkId)

router.get('/', listChores)
router.get('/archived', requireAdmin, listArchivedChores)
router.post('/', requireAdmin, createChore)
router.patch('/', requireAdmin, updateChores)
// Before /:id, which would read "archive" as an id.
router.patch('/archive', requireAdmin, archiveChores)
router.patch('/:id', requireAdmin, updateChore)
router.patch('/:id/archive', requireAdmin, archiveChore)
router.patch('/:id/reactivate', requireAdmin, reactivateChore)
// The service lets only the owner delete an archived one, with its history.
router.delete('/:id', requireAdmin, deleteChore)

// Members too, on a chore that allows it: the service checks.
router.post('/:id/options', addOption)
router.patch('/:id/options/:optionId', requireAdmin, updateOption)
router.delete('/:id/options/:optionId', requireAdmin, deleteOption)

router.post('/:id/logs', logChore)
router.get('/:id/logs/sent/:requestId', getSentLog)
router.get('/:id/logs', listLogsForChore)

module.exports = router
