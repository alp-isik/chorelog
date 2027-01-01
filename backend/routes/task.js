const express = require('express')
const router = express.Router()
const {
  createTask,
  listTasks,
  listArchivedTasks,
  updateTask,
  updateTasks,
  archiveTasks,
  archiveTask,
  reactivateTask,
  deleteTask,
} = require('../controllers/task')
const { addOption, updateOption, deleteOption } = require('../controllers/taskOption')
const { logCompletion, getSentLog, listCompletionsForTask } = require('../controllers/completion')
const { verifyToken, requireGroup, requireAdmin } = require('../middleware/auth')
const checkId = require('../middleware/checkId')

router.use(verifyToken, requireGroup)
router.param('id', checkId)
router.param('optionId', checkId)
router.param('taskId', checkId)

router.get('/', listTasks)
router.get('/archived', requireAdmin, listArchivedTasks)
router.post('/', requireAdmin, createTask)
router.patch('/', requireAdmin, updateTasks)
// Before /:id, which would read "archive" as an id.
router.patch('/archive', requireAdmin, archiveTasks)
router.patch('/:id', requireAdmin, updateTask)
router.patch('/:id/archive', requireAdmin, archiveTask)
router.patch('/:id/reactivate', requireAdmin, reactivateTask)
// The service lets only the owner delete an archived one, with its history.
router.delete('/:id', requireAdmin, deleteTask)

// Members too, on a chore that allows it: the service checks.
router.post('/:id/options', addOption)
router.patch('/:id/options/:optionId', requireAdmin, updateOption)
router.delete('/:id/options/:optionId', requireAdmin, deleteOption)

router.post('/:taskId/complete', logCompletion)
router.get('/:taskId/complete/:requestId', getSentLog)
router.get('/:taskId/completions', listCompletionsForTask)

module.exports = router
