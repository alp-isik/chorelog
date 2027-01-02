// Adds a ready-made chore list (data/choreLists.js) to a household: its categories, chores and
// options.

const { Category, Chore } = require('../models')
const { saveNewChore } = require('./chore')

async function categoryIdFor(name, householdId, transaction) {
  if (name === null) {
    return null
  }
  // The name index is case-insensitive, so "kitchen" finds "Kitchen".
  const [category] = await Category.findOrCreate({
    where: { householdId, name },
    transaction,
  })
  return category.id
}

// Skips a chore that the household has already, by its name, so loading a list twice adds nothing.
// Returns how many chores were added.
async function addChoreList(list, { householdId, userId }, transaction) {
  const activeChores = await Chore.findAll({
    where: { householdId, isActive: true },
    attributes: ['name'],
    transaction,
  })
  const takenNames = new Set(activeChores.map((chore) => chore.name.toLowerCase()))

  let added = 0
  for (const section of list) {
    const categoryId = await categoryIdFor(section.category, householdId, transaction)
    const newChores = section.chores.filter((chore) => !takenNames.has(chore.name.toLowerCase()))

    for (const { options, withKinds, ...fields } of newChores) {
      const newChore = { ...fields, categoryId, householdId, createdByUserId: userId }
      await saveNewChore(newChore, { options, withKinds }, transaction)
      added += 1
    }
  }
  return added
}

module.exports = { addChoreList }
