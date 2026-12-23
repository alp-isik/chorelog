// The chores of a household: adding, editing, archiving and deleting them, and the two
// lists of them. Their options are in taskOption.js.

const { DINNER_KINDS } = require('../data/dinnerKinds')
const { sequelize, Group, Task, TaskOption, Category } = require('../models')
const AppError = require('../utils/AppError')
const { checkLabelsDiffer, LIST_NEEDS_A_NAME } = require('../utils/optionLabels')
const { toWholeNumber } = require('../utils/wholeNumber')
const { checkRoomForChore, checkListLength, checkRoomForNames } = require('./choreLimits')
const { sortUnderKinds } = require('./dinnerKinds')
const { lockAsAdmin, lockAsOwner } = require('./groupLocks')
const { withLastLogs } = require('./lastLogs')
const { pointsFields, toTaskResponse } = require('./points')

// The fields that updateTask can change.
const EDITABLE_FIELDS = [
  'name',
  'description',
  'categoryId',
  'basePoints',
  'priority',
  'requiresComment',
  'membersAddOptions',
]

const OPTIONS_ONLY = 'Only a chore with options can let members add options.'

// Options are sorted by id: the order they were created in.
const optionsInclude = { model: TaskOption, as: 'options' }
const optionsOrder = [optionsInclude, 'id', 'ASC']
const categoryInclude = { model: Category, as: 'category' }
// The household's time zone, to know when today starts.
const groupInclude = { model: Group, as: 'group', attributes: ['timeZone'] }

// Throws a 404 when the task is not there, or is in another group.
async function findInGroup(id, groupId, options = {}) {
  const task = await Task.findOne({ where: { id, groupId }, ...options })
  if (!task) {
    throw new AppError(404, 'This chore is gone already.')
  }
  return task
}

// Every answer with one task has the same shape: the task with its options and its
// category, like the list (which also says when each was last logged). Read again
// after the change: a task deleted at the same moment is gone, so 404.
async function readTask(id, groupId) {
  const task = await findInGroup(id, groupId, {
    include: [optionsInclude, categoryInclude],
    order: [optionsOrder],
  })
  return toTaskResponse(task)
}

// flags: { name: value }. Each is true, false or not sent. Text like "false" is
// refused, because the code would count it as true.
function checkFlags(flags) {
  for (const [name, value] of Object.entries(flags)) {
    if (value !== undefined && typeof value !== 'boolean') {
      throw new AppError(400, `${name} must be true or false.`)
    }
  }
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

// The options of a new task: a list of objects like { label, points }, each with its own
// name. The model checks the label and the points. Only a task where members add options
// may start with none: they add the first one.
function checkOptions(options, membersAddOptions) {
  const isList =
    Array.isArray(options) && options.every((opt) => typeof opt === 'object' && opt !== null)

  if (!isList || (options.length === 0 && !membersAddOptions)) {
    throw new AppError(
      400,
      membersAddOptions
        ? 'options must be a list of { label, points }.'
        : 'hasOptions is true, so options must be a list of at least one { label, points }.',
    )
  }
  checkLabelsDiffer(options.map(({ label }) => label))
}

function checkNewTask({
  basePoints,
  hasOptions,
  requiresComment,
  membersAddOptions,
  withKinds,
  options,
}) {
  checkFlags({ hasOptions, requiresComment, membersAddOptions, withKinds })
  if (membersAddOptions && !hasOptions) {
    throw new AppError(400, OPTIONS_ONLY)
  }
  if (withKinds && !membersAddOptions) {
    throw new AppError(400, 'Only a chore where members add options can have kinds.')
  }
  if (hasOptions) {
    checkOptions(options, membersAddOptions)
    checkListLength(countNewNames({ hasOptions, withKinds, options }))
  }
  if (!hasOptions && (basePoints === undefined || basePoints === null)) {
    throw new AppError(400, 'The chore needs points, or options with points.')
  }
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
  const names = []
  for (const { label, points } of options ?? []) {
    const worth = task.membersAddOptions ? pointsFields(points, task.basePoints) : { points }
    names.push(await TaskOption.create({ taskId: task.id, label, ...worth }, { transaction }))
  }
  if (withKinds) {
    await sortUnderKinds(task, names, transaction)
  }
  return task
}

// How many names a new task gets. A name that is the one of a kind of dinner counts twice,
// which only matters at the limit.
function countNewNames({ hasOptions, withKinds, options }) {
  if (!hasOptions) {
    return 0
  }
  return options.length + (withKinds ? DINNER_KINDS.length : 0)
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

// input: the body of the request. With hasOptions: true it has an options list, which
// may be empty only when membersAddOptions is true. All of it is under the household lock:
// two tries with one requestId give one task, and two tasks at once can't pass a limit.
async function createTask(currentUser, input) {
  const { groupId } = currentUser
  const { name, description, categoryId, basePoints, priority, withKinds, requestId } = input
  const fields = {
    name,
    description,
    categoryId,
    basePoints,
    priority,
    requiresComment: input.requiresComment,
    membersAddOptions: input.membersAddOptions,
    groupId,
    createdByUserId: currentUser.id,
    requestId,
  }
  const options = input.hasOptions ? input.options : undefined

  const taskId = await sequelize.transaction(async (t) => {
    await lockAsAdmin(currentUser, t)
    const sentId = await findSentTaskId(currentUser, requestId, t)
    if (sentId !== null) {
      return sentId
    }

    checkNewTask(input)
    await checkCategory(categoryId, groupId, t)
    await checkRoomForChore(groupId, t)
    await checkRoomForNames(groupId, countNewNames(input), t)
    const task = await saveNewTask(fields, { options, withKinds }, t)
    return task.id
  })
  return readTask(taskId, groupId)
}

async function listTasks({ id, groupId }) {
  const tasks = await Task.findAll({
    where: { groupId, isActive: true },
    include: [optionsInclude, categoryInclude, groupInclude],
    order: [[categoryInclude, 'name', 'ASC'], ['name', 'ASC'], optionsOrder],
  })
  return withLastLogs(tasks, id)
}

// The ones archived last come first.
async function listArchivedTasks(groupId) {
  const tasks = await Task.findAll({
    where: { groupId, isActive: false },
    include: [optionsInclude, categoryInclude],
    order: [['updatedAt', 'DESC'], optionsOrder],
  })
  return tasks.map(toTaskResponse)
}

async function hasActiveOption(taskId, transaction) {
  const count = await TaskOption.count({ where: { taskId, isActive: true }, transaction })
  return count > 0
}

// Edits in place, only the fields that are sent: the task keeps its id and its logs. New
// points or a new priority also change the points of past logs.
async function updateTask(currentUser, taskId, input) {
  const { groupId } = currentUser
  const { categoryId, requiresComment, membersAddOptions } = input

  // Under the household lock, like every change to an option: the last name
  // can't go at the moment this makes the list fixed.
  await sequelize.transaction(async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    const task = await findInGroup(taskId, groupId, { transaction })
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
    await task.save({ transaction })
  })

  return readTask(taskId, groupId)
}

// isActive false archives a task, true brings it back.
async function setTaskActive(currentUser, taskId, isActive) {
  await sequelize.transaction(async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    const task = await findInGroup(taskId, currentUser.groupId, { transaction })
    if (isActive && !task.isActive) {
      await checkRoomForChore(currentUser.groupId, transaction)
    }
    task.isActive = isActive
    await task.save({ transaction })
  })

  return readTask(taskId, currentUser.groupId)
}

// Deletes a task with its options and its logs. Only an archived one can go, and
// confirmName must be its exact name. Returns the name.
async function deleteTask(currentUser, taskId, confirmName) {
  // Check and delete under the household lock: a "Bring back" at the same moment
  // either comes first, so this check refuses, or waits and finds no task.
  return sequelize.transaction(async (transaction) => {
    await lockAsOwner(currentUser, transaction)
    const task = await findInGroup(taskId, currentUser.groupId, { transaction })
    if (task.isActive) {
      throw new AppError(400, 'Task must be archived before it can be permanently deleted.')
    }
    if (confirmName !== task.name) {
      throw new AppError(400, 'Confirmation name does not match task name.')
    }
    await task.destroy({ transaction }) // cascades to TaskOptions and TaskCompletions
    return task.name
  })
}

module.exports = {
  groupInclude,
  findInGroup,
  saveNewTask,
  createTask,
  listTasks,
  listArchivedTasks,
  updateTask,
  setTaskActive,
  deleteTask,
}
