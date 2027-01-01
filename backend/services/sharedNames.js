// Two chores of a household may have the same name, such as "Change the bed sheets" in two bedrooms.
// Where a list shows chores without the heading of their place, the app then says the place too.

const { Task } = require('../models')

// The chores that have the name of another one: Set(task id). tasks: [{ id, name }].
function sharingName(tasks) {
  const countOf = new Map()
  const nameOf = (task) => task.name.trim().toLowerCase()
  for (const task of tasks) {
    countOf.set(nameOf(task), (countOf.get(nameOf(task)) ?? 0) + 1)
  }
  return new Set(tasks.filter((task) => countOf.get(nameOf(task)) > 1).map(({ id }) => id))
}

// Of all chores of the household. The archived ones count too, as their logs stay in the numbers.
async function sharingNameInGroup(groupId) {
  return sharingName(await Task.findAll({ where: { groupId }, attributes: ['id', 'name'] }))
}

// What the query of a chore needs for placeOf.
const PLACE_FIELDS = ['roomScope', 'roomKind', 'roomId']

// Where a chore belongs, for a list of chores: { sharesName, roomScope, roomKind, roomId, category }.
// task: read with PLACE_FIELDS and its category. sharing: from one of the two above.
function placeOf(task, sharing) {
  const { roomScope, roomKind, roomId, category } = task
  return {
    sharesName: sharing.has(task.id),
    roomScope,
    roomKind,
    roomId,
    category: category ? { name: category.name } : null,
  }
}

module.exports = { PLACE_FIELDS, placeOf, sharingName, sharingNameInGroup }
