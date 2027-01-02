// The household of the user who sends the request, to read from it. It can be gone since
// verifyToken: the last person left it in another tab, or a trial ended.

const { Household } = require('../models')
const AppError = require('../utils/AppError')
const { NOT_ANY_MORE } = require('../utils/roles')

async function findHousehold(householdId, options) {
  const household = await Household.findByPk(householdId, options)
  if (!household) {
    throw new AppError(403, NOT_ANY_MORE)
  }
  return household
}

module.exports = { findHousehold }
