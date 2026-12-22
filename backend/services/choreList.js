// Adds a ready-made chore list (data/choreLists.js) to a household: its
// categories, chores and options.

const { Category, Task } = require('../models')
const { saveNewTask } = require('./task')

async function categoryIdFor(name, groupId, transaction) {
  if (name === null) {
    return null
  }
  // The name index is case-insensitive, so "kitchen" finds "Kitchen".
  const [category] = await Category.findOrCreate({
    where: { groupId, name },
    transaction,
  })
  return category.id
}

// A chore whose name an active chore of the household has already is
// skipped, so loading a list twice adds nothing. Returns how many chores
// were added.
async function addChoreList(list, { groupId, userId }, transaction) {
  const activeTasks = await Task.findAll({
    where: { groupId, isActive: true },
    attributes: ['name'],
    transaction,
  })
  const takenNames = new Set(activeTasks.map((task) => task.name.toLowerCase()))

  let added = 0
  for (const section of list) {
    const categoryId = await categoryIdFor(section.category, groupId, transaction)
    const newChores = section.chores.filter((chore) => !takenNames.has(chore.name.toLowerCase()))

    for (const { options, withKinds, ...fields } of newChores) {
      const newTask = { ...fields, categoryId, groupId, createdByUserId: userId }
      await saveNewTask(newTask, { options, withKinds }, transaction)
      added += 1
    }
  }
  return added
}

module.exports = { addChoreList }
