const daysOffService = require('../services/daysOff')

// GET /api/days-off
async function listDaysOff(req, res) {
  const daysOff = await daysOffService.listDaysOff(req.user.householdId)

  res.json({ daysOff })
}

// POST /api/days-off
async function addDaysOff(req, res) {
  const { isNew, dayOff } = await daysOffService.addDaysOff(req.user, req.body)

  res.status(isNew ? 201 : 200).json(dayOff)
}

// PATCH /api/days-off/:id
async function changeDaysOff(req, res) {
  const dayOff = await daysOffService.changeDaysOff(req.user, req.params.id, req.body)

  res.json(dayOff)
}

// DELETE /api/days-off/:id
async function removeDaysOff(req, res) {
  await daysOffService.removeDaysOff(req.user, req.params.id)

  res.status(204).end()
}

module.exports = { listDaysOff, addDaysOff, changeDaysOff, removeDaysOff }
