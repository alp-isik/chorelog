// Reading the chores of a household: one of them, the list with the last logs of each, and the
// archived ones.

const { Category, Group, Task, TaskOption } = require('../models')
const AppError = require('../utils/AppError')
const { withLastLogs } = require('./lastLogs')
const { toTaskResponse } = require('./points')
const { sharingName, sharingNameInGroup } = require('./sharedNames')

// Options are sorted by id: the order they were created in.
const optionsInclude = { model: TaskOption, as: 'options' }
const optionsOrder = [optionsInclude, 'id', 'ASC']
const categoryInclude = { model: Category, as: 'category' }
// The household's time zone, to know when today starts.
const groupInclude = { model: Group, as: 'group', attributes: ['timeZone'] }

// Throws a 404 when the task is not there, or is in another group.
async function findTaskInGroup(id, groupId, query = {}) {
  const task = await Task.findOne({ where: { id, groupId }, ...query })
  if (!task) {
    throw new AppError(404, 'This chore is gone already.')
  }
  return task
}

// Every answer with one task has the same shape: the task with its options and its
// category, like the list (which also says when each was last logged). Read again
// after the change: a task deleted at the same moment is gone, so 404.
async function readTask(id, groupId) {
  const task = await findTaskInGroup(id, groupId, {
    include: [optionsInclude, categoryInclude],
    order: [optionsOrder],
  })
  return toTaskResponse(task)
}

async function listTasks({ id, groupId }) {
  const tasks = await Task.findAll({
    where: { groupId, isActive: true },
    include: [optionsInclude, categoryInclude, groupInclude],
    order: [[categoryInclude, 'name', 'ASC'], ['name', 'ASC'], optionsOrder],
  })
  const listed = await withLastLogs(tasks, id)
  // The archived ones are not in this list.
  const sharing = sharingName(listed)
  return listed.map((task) => ({ ...task, sharesName: sharing.has(task.id) }))
}

// The ones archived last come first.
async function listArchivedTasks(groupId) {
  const [tasks, sharing] = await Promise.all([
    Task.findAll({
      where: { groupId, isActive: false },
      include: [optionsInclude, categoryInclude],
      order: [['updatedAt', 'DESC'], optionsOrder],
    }),
    sharingNameInGroup(groupId),
  ])
  return tasks.map((task) => ({ ...toTaskResponse(task), sharesName: sharing.has(task.id) }))
}

module.exports = { groupInclude, findTaskInGroup, readTask, listTasks, listArchivedTasks }
