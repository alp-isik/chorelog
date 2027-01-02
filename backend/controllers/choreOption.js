const choreOptionService = require('../services/choreOption')

// POST /api/chores/:id/options
// The service refuses a member on some chores.
async function addOption(req, res) {
  const option = await choreOptionService.addOption(req.user, req.params.id, req.body)

  res.status(201).json({ option })
}

// PATCH /api/chores/:id/options/:optionId
async function updateOption(req, res) {
  const { id, optionId } = req.params
  const option = await choreOptionService.updateOption(req.user, id, optionId, req.body)

  res.json({ option })
}

// DELETE /api/chores/:id/options/:optionId
async function deleteOption(req, res) {
  const { id, optionId } = req.params
  const { option, archived } = await choreOptionService.deleteOption(req.user, id, optionId)

  if (archived) {
    return res.json({
      message: `"${option.label}" has been archived. Its logs are kept.`,
      option,
    })
  }
  res.json({ message: `"${option.label}" has been deleted.` })
}

module.exports = { addOption, updateOption, deleteOption }
