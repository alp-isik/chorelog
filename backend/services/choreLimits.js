// The most chores and categories a household can have, and the most names on its lists. No real
// home comes near them. Without them, one account could make a list so long that reading it stops
// the API for everyone. Check them under the household lock (householdLocks.js), so two changes at
// once can't pass one together.

const { Category, Chore, ChoreOption } = require('../models')
const AppError = require('../utils/AppError')

// Archived chores don't count.
const MAX_CHORES = 300
// Here they do: every log reads the names of all chores (sharedNames.js).
const MAX_CHORES_WITH_ARCHIVED = 2000
const MAX_CATEGORIES = 100
// On the list of one chore. Removed names don't count.
const MAX_NAMES = 200
// On all lists of a household. Here the removed names and the archived chores count too,
// because the API still reads them for their logs.
const MAX_HOUSEHOLD_NAMES = 2000

// For a chore that comes on the list: a new one, or one from the archive.
async function checkRoomForChore(householdId, transaction) {
  const count = await Chore.count({ where: { householdId, isActive: true }, transaction })
  if (count >= MAX_CHORES) {
    throw new AppError(400, `A household can have at most ${MAX_CHORES} chores. Archive one first.`)
  }
}

// For a chore that is added. One that is brought back from the archive is counted already.
async function checkRoomForNewChore(householdId, transaction) {
  await checkRoomForChore(householdId, transaction)
  const count = await Chore.count({ where: { householdId }, transaction })
  if (count >= MAX_CHORES_WITH_ARCHIVED) {
    throw new AppError(
      400,
      `A household can have at most ${MAX_CHORES_WITH_ARCHIVED} chores, also counting the archived ones. The owner can delete an archived one for good.`,
    )
  }
}

async function checkRoomForCategory(householdId, transaction) {
  const count = await Category.count({ where: { householdId }, transaction })
  if (count >= MAX_CATEGORIES) {
    throw new AppError(
      400,
      `A household can have at most ${MAX_CATEGORIES} categories. Delete one first.`,
    )
  }
}

// count: the names on the list after the change.
function checkListLength(count) {
  if (count > MAX_NAMES) {
    throw new AppError(400, `A list can have at most ${MAX_NAMES} names.`)
  }
}

// added: how many new names the change saves.
async function checkRoomForNames(householdId, added, transaction) {
  if (added === 0) {
    return
  }
  const count = await ChoreOption.count({
    include: [{ model: Chore, attributes: [], where: { householdId } }],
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
  checkRoomForChore,
  checkRoomForNewChore,
  checkRoomForCategory,
  checkListLength,
  checkRoomForNames,
}
