const statsService = require('../services/stats')

// GET /api/stats?period=week (or month, year, all, range&from=2026-12-01&to=2026-12-07)
async function getStats(req, res) {
  const stats = await statsService.statsForGroup(
    req.user.groupId,
    req.query.period,
    req.query.from,
    req.query.to,
  )

  res.json(stats)
}

module.exports = { getStats }
