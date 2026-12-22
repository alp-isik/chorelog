const taskOptionService = require('../services/taskOption')

// POST /api/tasks/:id/options
// Admins, and members on a chore with membersAddOptions or with no list.
async function addOption(req, res) {
  const option = await taskOptionService.addOption(req.user, req.params.id, req.body)

  res.status(201).json({ option })
}

// PATCH /api/tasks/:id/options/:optionId
// Admin only.
async function updateOption(req, res) {
  const { id, optionId } = req.params
  const option = await taskOptionService.updateOption(req.user, id, optionId, req.body)

  res.json({ option })
}

// DELETE /api/tasks/:id/options/:optionId
// Admin only.
async function deleteOption(req, res) {
  const { id, optionId } = req.params
  const { option, archived } = await taskOptionService.deleteOption(req.user, id, optionId)

  if (archived) {
    return res.json({
      message: `"${option.label}" has been archived. Its logged completions are kept.`,
      option,
    })
  }
  res.json({ message: `"${option.label}" has been deleted.` })
}

module.exports = { addOption, updateOption, deleteOption }
