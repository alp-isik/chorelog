// The most chores a household can have, and the most names on their lists. No real home
// comes near them. Without them, one account could make a list so long that reading it
// stops the API for everyone. Check them under the household lock (groupLocks.js), so two
// changes at once can't pass one together.

const { Task, TaskOption } = require('../models')
const AppError = require('../utils/AppError')

// Archived chores don't count.
const MAX_CHORES = 300
// On the list of one chore. Removed names don't count.
const MAX_NAMES = 200
// On all lists of a household. Here the removed names and the archived chores count too,
// because the API still reads them for their logs.
const MAX_HOUSEHOLD_NAMES = 2000

async function checkRoomForChore(groupId, transaction) {
  const count = await Task.count({ where: { groupId, isActive: true }, transaction })
  if (count >= MAX_CHORES) {
    throw new AppError(400, `A household can have at most ${MAX_CHORES} chores. Archive one first.`)
  }
}

// count: the names on the list after the change.
function checkListLength(count) {
  if (count > MAX_NAMES) {
    throw new AppError(400, `A list can have at most ${MAX_NAMES} names.`)
  }
}

// added: how many new names the change saves.
async function checkRoomForNames(groupId, added, transaction) {
  if (added === 0) {
    return
  }
  const count = await TaskOption.count({
    include: [{ model: Task, attributes: [], where: { groupId } }],
    transaction,
  })
  if (count + added > MAX_HOUSEHOLD_NAMES) {
    throw new AppError(
      400,
      `The lists of a household can have at most ${MAX_HOUSEHOLD_NAMES} names together, also counting the removed ones.`,
    )
  }
}

module.exports = {
  MAX_CHORES,
  MAX_NAMES,
  MAX_HOUSEHOLD_NAMES,
  checkRoomForChore,
  checkListLength,
  checkRoomForNames,
}
