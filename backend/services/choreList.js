// Adds a ready-made chore list (data/choreLists.js) to a household: its
// categories, chores and options.
const { Category, Task, TaskOption } = require('../models')
const { sortUnderKinds } = require('./dinnerKinds')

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

    for (const chore of section.chores) {
      if (takenNames.has(chore.name.toLowerCase())) {
        continue
      }

      const hasOptions = chore.options !== undefined
      const task = await Task.create(
        {
          name: chore.name,
          categoryId,
          // On a chore with options: the points of an option a member adds,
          // and of a log with no option.
          basePoints: chore.basePoints ?? 0,
          priority: chore.priority,
          hasOptions,
          requiresComment: chore.requiresComment === true,
          membersAddOptions: chore.membersAddOptions === true,
          groupId,
          createdByUserId: userId,
        },
        { transaction },
      )

      // One at a time, in order: their ids decide the order they are shown in.
      for (const option of chore.options ?? []) {
        await TaskOption.create(
          { taskId: task.id, label: option.label, points: option.points },
          { transaction },
        )
      }
      if (chore.withKinds) {
        await sortUnderKinds(task, transaction)
      }
      added += 1
    }
  }
  return added
}

module.exports = { addChoreList }
