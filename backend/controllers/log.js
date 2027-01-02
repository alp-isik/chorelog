const changeService = require('../services/changeLog')
const logService = require('../services/log')
const logList = require('../services/logList')

// POST /api/chores/:id/logs
async function logChore(req, res) {
  const logged = await logService.logChore(req.user, req.params.id, req.body)

  res.status(201).json(logged)
}

// GET /api/chores/:id/logs/sent/:requestId
async function getSentLog(req, res) {
  const { id, requestId } = req.params
  const answer = await logService.getSentLog(req.user, id, requestId)

  res.json(answer)
}

// GET /api/logs?days=30
async function listRecentLogs(req, res) {
  const logs = await logList.listRecent(req.user.householdId, req.query.days)

  res.json({ logs })
}

// GET /api/logs/page?userId=2&period=month&after=2026-12-18T10:30:00.000Z_57
async function listLogsPage(req, res) {
  const page = await logList.pageForHousehold(req.user.householdId, req.query)

  res.json(page)
}

// GET /api/chores/:id/logs?period=month&after=2026-12-18T10:30:00.000Z_57
// GET /api/chores/:id/logs?from=2026-12-01&to=2026-12-07
async function listLogsForChore(req, res) {
  const page = await logList.pageForChore(req.user.householdId, req.params.id, req.query)

  res.json(page)
}

// PATCH /api/logs/:id, with { day: "2026-12-29" } or the parts of the log to correct
async function changeLog(req, res) {
  const changed = await changeService.changeLog(req.user, req.params.id, req.body)

  res.json(changed)
}

// DELETE /api/logs/:id
async function deleteLog(req, res) {
  await changeService.deleteLog(req.user, req.params.id)

  res.json({ message: 'Log deleted.' })
}

// POST /api/logs/remove, with { ids: [12, 15] }
async function deleteLogs(req, res) {
  await changeService.deleteLogs(req.user, req.body)

  res.json({ message: 'Logs deleted.' })
}

module.exports = {
  logChore,
  getSentLog,
  listRecentLogs,
  listLogsPage,
  listLogsForChore,
  changeLog,
  deleteLog,
  deleteLogs,
}
