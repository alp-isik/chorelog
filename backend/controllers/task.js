const taskService = require('../services/task')

// POST /api/tasks
// Admin only. withKinds: true gives a chore where members add options the kinds of dinner.
async function createTask(req, res) {
  const task = await taskService.createTask(req.user, req.body)

  res.status(201).json({ task })
}

// GET /api/tasks
// All group members.
async function listTasks(req, res) {
  const tasks = await taskService.listTasks(req.user.groupId)

  res.json({ tasks })
}

// GET /api/tasks/archived
// Admin only. The "archive view" where reactivate / permanent delete happen.
async function listArchivedTasks(req, res) {
  const tasks = await taskService.listArchivedTasks(req.user.groupId)

  res.json({ tasks })
}

// PATCH /api/tasks/:id
// Admin only. Options are edited through their own routes (controllers/taskOption.js).
async function updateTask(req, res) {
  const task = await taskService.updateTask(req.user, req.params.id, req.body)

  res.json({ task })
}

// PATCH /api/tasks/:id/archive
// Admin only. Reactivate undoes it.
async function archiveTask(req, res) {
  const task = await taskService.setTaskActive(req.user, req.params.id, false)

  res.json({ task })
}

// PATCH /api/tasks/:id/reactivate
// Admin only.
async function reactivateTask(req, res) {
  const task = await taskService.setTaskActive(req.user, req.params.id, true)

  res.json({ task })
}

// DELETE /api/tasks/:id
// Owner only, because it deletes the task's history. The body has its name as confirmName.
async function deleteTask(req, res) {
  const name = await taskService.deleteTask(req.user, req.params.id, req.body.confirmName)

  res.json({ message: `"${name}" has been permanently deleted.` })
}

module.exports = {
  createTask,
  listTasks,
  listArchivedTasks,
  updateTask,
  archiveTask,
  reactivateTask,
  deleteTask,
}
