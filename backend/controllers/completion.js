const completionService = require('../services/completion')
const completionList = require('../services/completionList')

// POST /api/tasks/:taskId/complete
async function completeTask(req, res) {
  const logged = await completionService.logCompletion(req.user, req.params.taskId, req.body)

  res.status(201).json(logged)
}

// GET /api/tasks/:taskId/complete/:requestId
async function getSentLog(req, res) {
  const { taskId, requestId } = req.params
  const answer = await completionService.getSentLog(req.user, taskId, requestId)

  res.json(answer)
}

// GET /api/completions?days=30
async function listCompletions(req, res) {
  const completions = await completionList.listForGroup(req.user.groupId, req.query.days)

  res.json({ completions })
}

// GET /api/completions/page?userId=2&period=month&after=2026-12-18T10:30:00.000Z_57
async function listCompletionsPage(req, res) {
  const page = await completionList.pageForGroup(req.user.groupId, req.query)

  res.json(page)
}

// GET /api/completions/months
async function listMonths(req, res) {
  const months = await completionList.monthsWithLogs(req.user.groupId)

  res.json({ months })
}

// GET /api/tasks/:taskId/completions?period=month&after=2026-12-18T10:30:00.000Z_57
// GET /api/tasks/:taskId/completions?from=2026-12-01&to=2026-12-07
async function listCompletionsForTask(req, res) {
  const { taskId } = req.params
  const page = await completionList.pageForTask(req.user.groupId, taskId, req.query)

  res.json(page)
}

// DELETE /api/completions/:id
async function deleteCompletion(req, res) {
  await completionService.deleteCompletion(req.user, req.params.id)

  res.json({ message: 'Completion deleted.' })
}

module.exports = {
  completeTask,
  getSentLog,
  listCompletions,
  listCompletionsPage,
  listMonths,
  listCompletionsForTask,
  deleteCompletion,
}
