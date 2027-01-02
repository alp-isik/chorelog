const chartService = require('../services/chart')
const { statsForTask } = require('../services/choreStats')
const { statsForGroup } = require('../services/stats')

// GET /api/stats?period=week (or day, lastWeek, month, lastMonth, year, all, range&from=2026-12-01&to=2026-12-07)
async function getStats(req, res) {
  const { period, from, to } = req.query
  const stats = await statsForGroup(req.user.groupId, period, from, to)

  res.json(stats)
}

// GET /api/stats/chores/:taskId?period=month (the same periods)
async function getChoreStats(req, res) {
  const { period, from, to } = req.query
  const { taskId } = req.params
  const stats = await statsForTask(req.user.groupId, taskId, period, from, to)

  res.json(stats)
}

// GET /api/stats/chart?period=year (or week, month, all) &day=2026-03-15 (a day in it, or today)
async function getChart(req, res) {
  const { period, day } = req.query
  const chart = await chartService.chartForGroup(req.user.groupId, period, day)

  res.json(chart)
}

module.exports = { getStats, getChoreStats, getChart }
