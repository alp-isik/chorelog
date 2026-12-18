const statsService = require('../services/stats')

// GET /api/stats?period=week (or month, year, all, range&from=2026-12-01&to=2026-12-07)
async function getStats(req, res) {
  const { period, from, to } = req.query
  const stats = await statsService.statsForGroup(req.user.groupId, period, from, to)

  res.json(stats)
}

// GET /api/stats/chores/:taskId?period=month (the same periods)
async function getChoreStats(req, res) {
  const { period, from, to } = req.query
  const { taskId } = req.params
  const stats = await statsService.statsForTask(req.user.groupId, taskId, period, from, to)

  res.json(stats)
}

module.exports = { getStats, getChoreStats }
