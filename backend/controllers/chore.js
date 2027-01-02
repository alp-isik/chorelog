const choreService = require('../services/chore')
const readService = require('../services/readChores')

// POST /api/chores
// withKinds: true gives a chore where members add options the kinds of dinner.
async function createChore(req, res) {
  const chore = await choreService.createChore(req.user, req.body)

  res.status(201).json({ chore })
}

// GET /api/chores
async function listChores(req, res) {
  const chores = await readService.listChores(req.user)

  res.json({ chores })
}

// GET /api/chores/archived
// The "archive view" where reactivate / permanent delete happen.
async function listArchivedChores(req, res) {
  const chores = await readService.listArchivedChores(req.user.householdId)

  res.json({ chores })
}

// PATCH /api/chores/:id
// Options are edited through their own routes (controllers/choreOption.js).
async function updateChore(req, res) {
  const chore = await choreService.updateChore(req.user, req.params.id, req.body)

  res.json({ chore })
}

// PATCH /api/chores
// Many at once, each with its own fields: { chores: [{ id, ...fields }] }. Answers the ids of the ones
// that are still there.
async function updateChores(req, res) {
  const ids = await choreService.updateChores(req.user, req.body.chores)

  res.json({ ids })
}

// PATCH /api/chores/archive
// Many at once: { ids }. The same answer.
async function archiveChores(req, res) {
  const ids = await choreService.archiveChores(req.user, req.body.ids)

  res.json({ ids })
}

// PATCH /api/chores/:id/archive
// Reactivate undoes it.
async function archiveChore(req, res) {
  const chore = await choreService.setChoreActive(req.user, req.params.id, false)

  res.json({ chore })
}

// PATCH /api/chores/:id/reactivate
async function reactivateChore(req, res) {
  const chore = await choreService.setChoreActive(req.user, req.params.id, true)

  res.json({ chore })
}

// DELETE /api/chores/:id
// For an archived chore, the body has its name as confirmName.
async function deleteChore(req, res) {
  const name = await choreService.deleteChore(req.user, req.params.id, req.body.confirmName)

  res.json({ message: `"${name}" has been permanently deleted.` })
}

module.exports = {
  createChore,
  listChores,
  listArchivedChores,
  updateChore,
  updateChores,
  archiveChores,
  archiveChore,
  reactivateChore,
  deleteChore,
}
