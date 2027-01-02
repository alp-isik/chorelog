const changeService = require('../services/changeCompletion')
const completionService = require('../services/completion')
const completionList = require('../services/completionList')

// POST /api/tasks/:taskId/complete
async function logCompletion(req, res) {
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
async function listRecentCompletions(req, res) {
  const completions = await completionList.listRecent(req.user.groupId, req.query.days)

  res.json({ completions })
}

// GET /api/completions/page?userId=2&period=month&after=2026-12-18T10:30:00.000Z_57
async function listCompletionsPage(req, res) {
  const page = await completionList.pageForGroup(req.user.groupId, req.query)

  res.json(page)
}

// GET /api/tasks/:taskId/completions?period=month&after=2026-12-18T10:30:00.000Z_57
// GET /api/tasks/:taskId/completions?from=2026-12-01&to=2026-12-07
async function listCompletionsForTask(req, res) {
  const { taskId } = req.params
  const page = await completionList.pageForTask(req.user.groupId, taskId, req.query)

  res.json(page)
}

// PATCH /api/completions/:id, with { day: "2026-12-29" } or the parts of the log to correct
async function changeCompletion(req, res) {
  const changed = await changeService.changeCompletion(req.user, req.params.id, req.body)

  res.json(changed)
}

// DELETE /api/completions/:id
async function deleteCompletion(req, res) {
  await changeService.deleteCompletion(req.user, req.params.id)

  res.json({ message: 'Completion deleted.' })
}

// POST /api/completions/remove, with { ids: [12, 15] }
async function deleteCompletions(req, res) {
  await changeService.deleteCompletions(req.user, req.body)

  res.json({ message: 'Completions deleted.' })
}

module.exports = {
  logCompletion,
  getSentLog,
  listRecentCompletions,
  listCompletionsPage,
  listCompletionsForTask,
  changeCompletion,
  deleteCompletion,
  deleteCompletions,
}
