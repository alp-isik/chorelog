// The household of the user who sends the request, to read from it. It can be gone since
// verifyToken: the last person left it in another tab, or a trial ended.

const { Group } = require('../models')
const AppError = require('../utils/AppError')
const { NOT_ANY_MORE } = require('../utils/roles')

async function findGroup(groupId, options) {
  const group = await Group.findByPk(groupId, options)
  if (!group) {
    throw new AppError(403, NOT_ANY_MORE)
  }
  return group
}

module.exports = { findGroup }
