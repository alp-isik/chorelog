// The one-time sort of the dinner chores from before there were kinds
// (scripts/sortDishes.js).

const { sequelize, Task, TaskOption } = require('../models')
const { isDinner } = require('../data/dinnerKinds')
const { hasKinds, sortUnderKinds } = require('./dinnerKinds')
const { lockGroup } = require('./groupLocks')

// The moves of one chore, or null when it has kinds already. The same lock as every
// change to an option, then the chore is read under it.
async function sortChore(taskId, groupId, transaction) {
  await lockGroup(groupId, transaction)
  const options = await TaskOption.findAll({ where: { taskId }, transaction })
  if (hasKinds(options)) {
    return null
  }
  return sortUnderKinds(await Task.findByPk(taskId, { transaction }), transaction)
}

// Sorts the dishes of each dinner chore of a household that has no kinds yet, also of an
// archived chore. Only where members add options: a fixed list stays as it is.
// save false: works it all out, then takes it back.
// Returns [{ chore, moves: [{ label, kind }] }].
async function sortOldDinners(groupId, { save }) {
  const tasks = await Task.findAll({
    where: { groupId, membersAddOptions: true },
    order: [['id', 'ASC']],
  })

  const sorted = []
  for (const { id, name } of tasks.filter((task) => isDinner(task.name))) {
    const transaction = await sequelize.transaction()
    const moves = await sortChore(id, groupId, transaction).catch(async (error) => {
      await transaction.rollback()
      throw error
    })
    await (save ? transaction.commit() : transaction.rollback())
    if (moves) {
      sorted.push({ chore: name, moves })
    }
  }
  return sorted
}

module.exports = { sortOldDinners }
