// The chores of a household: adding, editing, archiving and deleting them, and the two
// lists of them. Their options are in taskOption.js.

const { DINNER_KINDS } = require('../data/dinnerKinds')
const { sequelize, Group, Room, Task, TaskCompletion, TaskOption, Category } = require('../models')
const AppError = require('../utils/AppError')
const { checkFlags } = require('../utils/flags')
const { OWNER_ONLY } = require('../utils/roles')
const { checkLabelsDiffer, LIST_NEEDS_A_NAME } = require('../utils/optionLabels')
const { parseId, toWholeNumber } = require('../utils/wholeNumber')
const {
  checkRoomForChore,
  checkRoomForNewChore,
  checkListLength,
  checkRoomForNames,
} = require('./choreLimits')
const { sortUnderKinds } = require('./dinnerKinds')
const { lockAsAdmin } = require('./groupLocks')
const { withLastLogs } = require('./lastLogs')
const { pointsColumns, toTaskResponse } = require('./points')
const { sharingName, sharingNameInGroup } = require('./sharedNames')

// The fields that updateTask can change.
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

const OPTIONS_ONLY = 'Only a chore with options can let members add options.'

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

// Not sent or null means "no category". Every other value must be the id of a category
// in the household, so 0, false and "" are refused too. The id must be a whole number
// (12 or "12"): MySQL would read "12abc" as 12.
async function checkCategory(categoryId, groupId, transaction) {
  if (categoryId === undefined || categoryId === null) {
    return
  }
  const id = toWholeNumber(categoryId)
  const category =
    id === null ? null : await Category.findOne({ where: { id, groupId }, transaction })
  if (!category) {
    throw new AppError(400, 'Category not found.')
  }
}

// The room of a chore that is done in one room: one that the home has now.
async function checkRoom(roomId, groupId, transaction) {
  if (roomId === undefined || roomId === null) {
    throw new AppError(400, 'Pick the room.')
  }
  const id = toWholeNumber(roomId)
  const room =
    id === null ? null : await Room.findOne({ where: { id, groupId, isActive: true }, transaction })
  if (!room) {
    throw new AppError(400, 'That room is not in this home any more.')
  }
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

// The options of a new task: a list of objects like { label, points }, each with its own
// name. The model checks the label and the points. Only a task where members add options
// may start with none: they add the first one.
function checkNewOptions(options, membersAddOptions) {
  const isList =
    Array.isArray(options) && options.every((opt) => typeof opt === 'object' && opt !== null)

  if (membersAddOptions && !isList) {
    throw new AppError(400, 'options must be a list of { label, points }.')
  }
  if (!isList || (options.length === 0 && !membersAddOptions)) {
    throw new AppError(
      400,
      'hasOptions is true, so options must be a list of at least one { label, points }.',
    )
  }
  checkLabelsDiffer(options.map(({ label }) => label))
}

// How many options a new task gets. One with the name of a kind of dinner counts twice,
// which only matters at the limit.
function countNewOptions({ hasOptions, withKinds, options }) {
  if (!hasOptions) {
    return 0
  }
  return options.length + (withKinds ? DINNER_KINDS.length : 0)
}

// What the model can't check. input: the body of the request.
async function checkNewTask(input, groupId, transaction) {
  const { basePoints, hasOptions, requiresComment, membersAddOptions, withKinds } = input
  checkFlags({ hasOptions, requiresComment, membersAddOptions, withKinds })
  if (membersAddOptions && !hasOptions) {
    throw new AppError(400, OPTIONS_ONLY)
  }
  if (withKinds && !membersAddOptions) {
    throw new AppError(400, 'Only a chore where members add options can have kinds.')
  }
  if (!hasOptions && (basePoints === undefined || basePoints === null)) {
    throw new AppError(400, 'The chore needs points, or options with points.')
  }
  if (hasOptions) {
    checkNewOptions(input.options, membersAddOptions)
  }

  const optionCount = countNewOptions(input)
  checkListLength(optionCount)
  await checkCategory(input.categoryId, groupId, transaction)
  if (input.roomScope === 'room') {
    await checkRoom(input.roomId, groupId, transaction)
  }
  await checkRoomForNewChore(groupId, transaction)
  await checkRoomForNames(groupId, optionCount, transaction)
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

async function hasActiveOption(taskId, transaction) {
  const count = await TaskOption.count({ where: { taskId, isActive: true }, transaction })
  return count > 0
}

// Edits in place, only the fields that are sent: the task keeps its id and its logs. New
// points or a new priority also change the points of past logs.
// Under the household lock, like every change to an option: the last one can't go at the moment this
// makes the list fixed.
async function saveEdit(task, input, transaction) {
  const { groupId } = task
  const { categoryId, requiresComment, membersAddOptions } = input
  await checkCategory(categoryId, groupId, transaction)
  checkFlags({ requiresComment, membersAddOptions })
  if (membersAddOptions && !task.hasOptions) {
    throw new AppError(400, OPTIONS_ONLY)
  }
  const becomesFixed = membersAddOptions === false && task.hasOptions
  if (becomesFixed && !(await hasActiveOption(task.id, transaction))) {
    throw new AppError(400, LIST_NEEDS_A_NAME)
  }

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
    await checkRoom(task.roomId, groupId, transaction)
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

// Changes all of them or none: change(task, transaction) runs for each one, and its error takes the others
// back. A task that is gone is no error, and one of another household counts as gone. Returns the ids
// of the tasks that are there.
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

// Deletes a task with its options and its logs. An admin can delete an active one that nobody
// ever logged. One with logs must be archived first, and an archived one is for the owner, with its exact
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
  groupInclude,
  findTaskInGroup,
  listTasks,
  listArchivedTasks,
  saveNewTask,
  createTask,
  updateTask,
  updateTasks,
  archiveTasks,
  setTaskActive,
  deleteTask,
}
