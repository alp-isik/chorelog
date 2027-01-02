const chartService = require('../services/chart')
const { statsForChore } = require('../services/choreStats')
const { statsForHousehold } = require('../services/stats')

// GET /api/stats?period=week (or day, lastWeek, month, lastMonth, year, all, range&from=2026-12-01&to=2026-12-07)
async function getStats(req, res) {
  const { period, from, to } = req.query
  const stats = await statsForHousehold(req.user.householdId, period, from, to)

  res.json(stats)
}

// GET /api/stats/chores/:choreId?period=month (the same periods)
async function getChoreStats(req, res) {
  const { period, from, to } = req.query
  const { choreId } = req.params
  const stats = await statsForChore(req.user.householdId, choreId, period, from, to)

  res.json(stats)
}

// GET /api/stats/chart?period=year (or week, month, all) &day=2026-03-15 (a day in it, or today)
async function getChart(req, res) {
  const { period, day } = req.query
  const chart = await chartService.chartForHousehold(req.user.householdId, period, day)

  res.json(chart)
}

module.exports = { getStats, getChoreStats, getChart }
