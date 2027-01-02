// Changing the chores of a household: adding, editing, archiving and deleting them. Reading them is
// in readTasks.js, what a chore can be in taskInput.js, and their options in taskOption.js.

const { sequelize, Task, TaskCompletion, TaskOption } = require('../models')
const AppError = require('../utils/AppError')
const { OWNER_ONLY } = require('../utils/roles')
const { parseId } = require('../utils/wholeNumber')
const { checkRoomForChore } = require('./choreLimits')
const { sortUnderKinds } = require('./dinnerKinds')
const { lockAsAdmin } = require('./groupLocks')
const { pointsColumns } = require('./points')
const { findTaskInGroup, readTask } = require('./readTasks')
const { checkEdit, checkNewTask, checkRoom } = require('./taskInput')

// The fields that an edit can change.
const EDITABLE_FIELDS = [
  'name',
  'description',
  'categoryId',
  'basePoints',
  'priority',
  'requiresComment',
  'membersAddOptions',
  'roomScope',
  'roomKind',
  'roomId',
  'roomPoints',
]

// As many as a household can have on its list (choreLimits.js).
const MAX_CHANGED_AT_ONCE = 300

// The id of the task this person added before with the same requestId: its
// answer got lost, and the app tries again. null when there is none.
async function findSentTaskId(currentUser, requestId, transaction) {
  if (typeof requestId !== 'string') {
    return null
  }
  const task = await Task.findOne({
    where: { createdByUserId: currentUser.id, groupId: currentUser.groupId, requestId },
    attributes: ['id'],
    transaction,
  })
  return task ? task.id : null
}

// Saves a new task with its options. options: [{ label, points }], or undefined for a task
// with no list. withKinds: it gets the kinds of dinner, with the options under them.
async function saveNewTask(fields, { options, withKinds }, transaction) {
  const task = await Task.create(
    {
      ...fields,
      hasOptions: options !== undefined,
      // With options: the points of an option a member adds, and of a log with no option.
      basePoints: options ? (fields.basePoints ?? 0) : fields.basePoints,
    },
    { transaction },
  )

  // One at a time, in order: their ids decide the order they are shown in. Where members
  // add options, one worth the same as the chore follows it, like one that is added later.
  const newOptions = []
  for (const { label, points } of options ?? []) {
    const worth = task.membersAddOptions ? pointsColumns(points, task.basePoints) : { points }
    newOptions.push(await TaskOption.create({ taskId: task.id, label, ...worth }, { transaction }))
  }
  if (withKinds) {
    await sortUnderKinds(task, newOptions, transaction)
  }
  return task
}

// All of it is under the household lock: two tries with one requestId give one task, and
// two tasks at once can't pass a limit.
async function createTask(currentUser, input) {
  const { groupId } = currentUser
  const taskId = await sequelize.transaction(async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    const sentId = await findSentTaskId(currentUser, input.requestId, transaction)
    if (sentId !== null) {
      return sentId
    }
    await checkNewTask(input, groupId, transaction)

    const fields = {
      name: input.name,
      description: input.description,
      categoryId: input.categoryId,
      basePoints: input.basePoints,
      priority: input.priority,
      requiresComment: input.requiresComment,
      membersAddOptions: input.membersAddOptions,
      roomScope: input.roomScope,
      roomKind: input.roomScope === 'kind' ? input.roomKind : null,
      roomId: input.roomScope === 'room' ? input.roomId : null,
      roomPoints: input.roomPoints,
      requestId: input.requestId,
      groupId,
      createdByUserId: currentUser.id,
    }
    const options = input.hasOptions ? input.options : undefined
    const task = await saveNewTask(fields, { options, withKinds: input.withKinds }, transaction)
    return task.id
  })
  return readTask(taskId, groupId)
}

// Edits in place, only the fields that are sent: the task keeps its id and its logs. New
// points or a new priority also change the points of past logs.
// Under the household lock, like every change to an option: the last one can't go at the moment this
// makes the list fixed.
async function saveEdit(task, input, transaction) {
  await checkEdit(task, input, transaction)

  for (const field of EDITABLE_FIELDS) {
    if (input[field] !== undefined) {
      task[field] = input[field]
    }
  }
  if (task.roomScope !== 'kind') {
    task.roomKind = null
  }
  if (task.roomScope !== 'room') {
    task.roomId = null
  } else if (input.roomScope !== undefined || input.roomId !== undefined) {
    // Only a place that is picked now: a chore whose room is gone can still get another name.
    await checkRoom(task.roomId, task.groupId, transaction)
  }
  await task.save({ transaction })
}

async function updateTask(currentUser, taskId, input) {
  const { groupId } = currentUser
  await sequelize.transaction(async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    const task = await findTaskInGroup(taskId, groupId, { transaction })
    await saveEdit(task, input, transaction)
  })
  return readTask(taskId, groupId)
}

function checkManyTasks(list, name) {
  if (!Array.isArray(list) || list.length === 0) {
    throw new AppError(400, `${name} must be a list with at least one chore.`)
  }
  if (list.length > MAX_CHANGED_AT_ONCE) {
    throw new AppError(400, `You can change at most ${MAX_CHANGED_AT_ONCE} chores at once.`)
  }
}

// Changes all of them or none: change(task, transaction) runs for each one, and its error takes the
// others back. A task that is gone is no error, and one of another household counts as gone. Returns
// the ids of the tasks that are there.
async function changeTasks(currentUser, ids, change) {
  return sequelize.transaction(async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    const tasks = await Task.findAll({
      where: { id: ids, groupId: currentUser.groupId },
      order: [['id', 'ASC']],
      transaction,
    })
    for (const task of tasks) {
      await change(task, transaction)
    }
    return tasks.map(({ id }) => id)
  })
}

// edits: [{ id, ...fields }], each with the fields of updateTask.
async function updateTasks(currentUser, edits) {
  checkManyTasks(edits, 'tasks')
  const byId = new Map(edits.map((edit) => [parseId(edit?.id), edit]))
  return changeTasks(currentUser, [...byId.keys()], (task, transaction) =>
    saveEdit(task, byId.get(task.id), transaction),
  )
}

async function archiveTasks(currentUser, ids) {
  checkManyTasks(ids, 'ids')
  return changeTasks(currentUser, ids.map(parseId), (task, transaction) =>
    task.update({ isActive: false }, { transaction }),
  )
}

// isActive false archives a task, true brings it back.
async function setTaskActive(currentUser, taskId, isActive) {
  await sequelize.transaction(async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    const task = await findTaskInGroup(taskId, currentUser.groupId, { transaction })
    if (isActive && !task.isActive) {
      await checkRoomForChore(currentUser.groupId, transaction)
    }
    task.isActive = isActive
    await task.save({ transaction })
  })

  return readTask(taskId, currentUser.groupId)
}

// Deletes a task with its options and its logs. An admin can delete an active one that nobody ever
// logged. One with logs must be archived first, and an archived one is for the owner, with its exact
// name as confirmName. Returns the name.
async function deleteTask(currentUser, taskId, confirmName) {
  // Under the household lock: a "Bring back" at the same moment either comes first, so
  // the check refuses, or waits and finds no task.
  return sequelize.transaction(async (transaction) => {
    const { actor } = await lockAsAdmin(currentUser, transaction)
    // The lock waits for a log of this task that is being saved, so the count below has it.
    const task = await findTaskInGroup(taskId, currentUser.groupId, { lock: true, transaction })
    if (task.isActive) {
      const timesLogged = await TaskCompletion.count({ where: { taskId: task.id }, transaction })
      if (timesLogged > 0) {
        throw new AppError(400, 'This chore has logs. Archive it first, then delete it for good.')
      }
    } else if (actor.role !== 'owner') {
      throw new AppError(403, OWNER_ONLY)
    } else if (confirmName !== task.name) {
      // The app sends the name from its list, so the chore got a new one since then.
      throw new AppError(400, 'This chore has another name now. Type the new one to delete it.')
    }
    await task.destroy({ transaction }) // cascades to TaskOptions and TaskCompletions
    return task.name
  })
}

module.exports = {
  saveNewTask,
  createTask,
  updateTask,
  updateTasks,
  archiveTasks,
  setTaskActive,
  deleteTask,
}
