const taskList = require('../services/readTasks')
const taskService = require('../services/task')

// POST /api/tasks
// withKinds: true gives a chore where members add options the kinds of dinner.
async function createTask(req, res) {
  const task = await taskService.createTask(req.user, req.body)

  res.status(201).json({ task })
}

// GET /api/tasks
async function listTasks(req, res) {
  const tasks = await taskList.listTasks(req.user)

  res.json({ tasks })
}

// GET /api/tasks/archived
// The "archive view" where reactivate / permanent delete happen.
async function listArchivedTasks(req, res) {
  const tasks = await taskList.listArchivedTasks(req.user.groupId)

  res.json({ tasks })
}

// PATCH /api/tasks/:id
// Options are edited through their own routes (controllers/taskOption.js).
async function updateTask(req, res) {
  const task = await taskService.updateTask(req.user, req.params.id, req.body)

  res.json({ task })
}

// PATCH /api/tasks
// Many at once, each with its own fields: { tasks: [{ id, ...fields }] }. Answers the ids of the ones
// that are still there.
async function updateTasks(req, res) {
  const ids = await taskService.updateTasks(req.user, req.body.tasks)

  res.json({ ids })
}

// PATCH /api/tasks/archive
// Many at once: { ids }. The same answer.
async function archiveTasks(req, res) {
  const ids = await taskService.archiveTasks(req.user, req.body.ids)

  res.json({ ids })
}

// PATCH /api/tasks/:id/archive
// Reactivate undoes it.
async function archiveTask(req, res) {
  const task = await taskService.setTaskActive(req.user, req.params.id, false)

  res.json({ task })
}

// PATCH /api/tasks/:id/reactivate
async function reactivateTask(req, res) {
  const task = await taskService.setTaskActive(req.user, req.params.id, true)

  res.json({ task })
}

// DELETE /api/tasks/:id
// For an archived chore, the body has its name as confirmName.
async function deleteTask(req, res) {
  const name = await taskService.deleteTask(req.user, req.params.id, req.body.confirmName)

  res.json({ message: `"${name}" has been permanently deleted.` })
}

module.exports = {
  createTask,
  listTasks,
  listArchivedTasks,
  updateTask,
  updateTasks,
  archiveTasks,
  archiveTask,
  reactivateTask,
  deleteTask,
}
