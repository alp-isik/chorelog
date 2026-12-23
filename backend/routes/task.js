const express = require('express')
const router = express.Router()
const {
  createTask,
  listTasks,
  listArchivedTasks,
  updateTask,
  archiveTask,
  reactivateTask,
  deleteTask,
} = require('../controllers/task')
const { addOption, updateOption, deleteOption } = require('../controllers/taskOption')
const { completeTask, getSentLog, listCompletionsForTask } = require('../controllers/completion')
const { verifyToken, requireGroup, requireAdmin, requireOwner } = require('../middleware/auth')
const checkId = require('../middleware/checkId')

router.use(verifyToken, requireGroup)
router.param('id', checkId)
router.param('optionId', checkId)
router.param('taskId', checkId)

router.get('/', listTasks)
router.get('/archived', requireAdmin, listArchivedTasks)
router.post('/', requireAdmin, createTask)
router.patch('/:id', requireAdmin, updateTask)
router.patch('/:id/archive', requireAdmin, archiveTask)
router.patch('/:id/reactivate', requireAdmin, reactivateTask)
// Owner only: it deletes the task's history too, and can't be undone.
router.delete('/:id', requireOwner, deleteTask)

// Members too, on a chore that allows it: the service checks.
router.post('/:id/options', addOption)
router.patch('/:id/options/:optionId', requireAdmin, updateOption)
router.delete('/:id/options/:optionId', requireAdmin, deleteOption)

router.post('/:taskId/complete', completeTask)
router.get('/:taskId/complete/:requestId', getSentLog)
router.get('/:taskId/completions', listCompletionsForTask)

module.exports = router
