const { Op, UniqueConstraintError, fn, col } = require('sequelize')
const { sequelize, Group, Task, TaskOption, TaskCompletion, Category, User } = require('../models')
const { lockGroup } = require('../services/group')
const { readPeriod } = require('../services/period')
const { DELETED_MEMBER } = require('../utils/deletedMember')
const { toWholeNumber } = require('../utils/wholeNumber')
const { checkLabelIsFree, LIST_NEEDS_A_NAME } = require('../utils/optionLabels')
const AppError = require('../utils/AppError')

// A task can only use a category from the user's own group. The id must be
// a whole number (12 or "12"): MySQL would read "12abc" as 12.
async function categoryInGroup(categoryId, groupId) {
  if (toWholeNumber(categoryId) === null) {
    return false
  }

  const category = await Category.findOne({
    where: { id: categoryId, groupId },
  })
  return !!category
}

// true, false or not sent. Text like "false" is refused, because the
// code would count it as true.
function isBooleanOrMissing(value) {
  if (value === undefined || typeof value === 'boolean') {
    return true
  }
  return false
}

// flags: { name: value }. The name of the first value that is not true,
// false or missing, or null.
function findBadFlag(flags) {
  const bad = Object.entries(flags).find(([, value]) => !isBooleanOrMissing(value))
  return bad ? bad[0] : null
}

// A list of options, each an object like { label, points }. The model
// checks the label and the points. Only a chore where members add options
// may start with none: they add the first one.
function isListOfOptions(options, mayBeEmpty) {
  if (!Array.isArray(options)) {
    return false
  }
  if (options.length === 0 && !mayBeEmpty) {
    return false
  }
  if (options.some((opt) => typeof opt !== 'object' || opt === null)) {
    return false
  }
  return true
}

// The fields PATCH /api/tasks/:id can change.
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

async function hasActiveOption(taskId, transaction) {
  const count = await TaskOption.count({ where: { taskId, isActive: true }, transaction })
  return count > 0
}

function findInGroup(id, groupId, options = {}) {
  return Task.findOne({ where: { id, groupId }, ...options })
}

// Options are sorted by id: the order they were created in.
const optionsInclude = { model: TaskOption, as: 'options' }
const optionsOrder = [{ model: TaskOption, as: 'options' }, 'id', 'ASC']
const categoryInclude = { model: Category, as: 'category' }
// The household's time zone, to know when today starts.
const groupInclude = { model: Group, as: 'group', attributes: ['timeZone'] }

// Who logged each task last, and how often it was done since the start of
// today: { lastLoggers: Map(task id -> { id, username }), timesToday:
// Map(task id -> times) }. taskTimes: Map(task id -> the time of its last
// log). A log with an amount of 3 counts as 3. One query reads the last log
// of each task and every log of today.
async function readLastAndToday(taskTimes, startOfToday) {
  const lastLoggers = new Map()
  const timesToday = new Map()
  if (taskTimes.size === 0) {
    return { lastLoggers, timesToday }
  }
  const logs = await TaskCompletion.findAll({
    attributes: ['taskId', 'quantity', 'completedAt'],
    where: {
      [Op.or]: [
        ...[...taskTimes].map(([taskId, completedAt]) => ({ taskId, completedAt })),
        { taskId: [...taskTimes.keys()], completedAt: { [Op.gte]: startOfToday } },
      ],
    },
    include: [{ model: User, as: 'user', attributes: ['id', 'username', 'isActive'] }],
    // The last log of a task comes last. Two logs for the same second: the
    // one typed in last counts.
    order: [
      ['completedAt', 'ASC'],
      ['id', 'ASC'],
    ],
  })
  for (const { taskId, quantity, completedAt, user } of logs) {
    // A deleted account keeps its logs, not its name.
    const username = user.isActive ? user.username : DELETED_MEMBER
    lastLoggers.set(taskId, { id: user.id, username })
    if (completedAt >= startOfToday) {
      timesToday.set(taskId, (timesToday.get(taskId) ?? 0) + quantity)
    }
  }
  return { lastLoggers, timesToday }
}

// The tasks as JSON, each task and option with lastLoggedAt: the time of
// its last log in the household, or null. The app sorts by it for "Not
// done in a while" and for the recent options first. Each task also has
// lastLoggedBy, the person of that log, or null, and timesToday, how often
// the household did it today, in its own time zone. The first query gives one
// row per task and option: the task's time is the latest of its rows.
// tasks: read with groupInclude, which the answer leaves out.
async function withLastLogs(tasks) {
  if (tasks.length === 0) {
    return []
  }
  const lastLogs = await TaskCompletion.findAll({
    attributes: ['taskId', 'selectedOptionId', [fn('MAX', col('completedAt')), 'lastLoggedAt']],
    where: { taskId: tasks.map((task) => task.id) },
    group: ['taskId', 'selectedOptionId'],
    raw: true,
  })
  const taskTimes = new Map()
  const optionTimes = new Map()
  for (const log of lastLogs) {
    const time = new Date(log.lastLoggedAt)
    if (!taskTimes.has(log.taskId) || time > taskTimes.get(log.taskId)) {
      taskTimes.set(log.taskId, time)
    }
    if (log.selectedOptionId !== null) {
      optionTimes.set(log.selectedOptionId, time)
    }
  }

  const today = readPeriod('day', null, null, tasks[0].group.timeZone)
  const { lastLoggers, timesToday } = await readLastAndToday(taskTimes, today.since)

  return tasks.map((task) => {
    const json = task.toJSON()
    delete json.group
    json.lastLoggedAt = taskTimes.get(task.id) ?? null
    json.lastLoggedBy = lastLoggers.get(task.id) ?? null
    json.timesToday = timesToday.get(task.id) ?? 0
    json.options = json.options.map((option) => ({
      ...option,
      lastLoggedAt: optionTimes.get(option.id) ?? null,
    }))
    return json
  })
}

// Every task answer has the same shape: the task with its options and its
// category, like the list (which also says when each was last logged). Read again after the change: a task deleted at
// the same moment is gone, so 404.
async function sendTask(res, id, groupId, status = 200) {
  const task = await findInGroup(id, groupId, {
    include: [optionsInclude, categoryInclude],
    order: [optionsOrder],
  })

  if (!task) {
    return res.status(404).json({ error: 'This chore is gone already.' })
  }
  res.status(status).json({ task })
}

// The id of the chore this person added before with the same requestId: its
// answer got lost, and the app tries again. null when there is none.
async function findSentTaskId(user, requestId) {
  if (typeof requestId !== 'string') {
    return null
  }
  const task = await Task.findOne({
    where: { createdByUserId: user.id, groupId: user.groupId, requestId },
    attributes: ['id'],
  })
  return task ? task.id : null
}

// POST /api/tasks
// Admin only. If hasOptions is true, expects an `options` array in the body,
// which may be empty only when membersAddOptions is true.
async function createTask(req, res) {
  const {
    name,
    description,
    categoryId,
    basePoints,
    priority,
    hasOptions,
    requiresComment,
    membersAddOptions,
    options,
    requestId,
  } = req.body

  const sentId = await findSentTaskId(req.user, requestId)
  if (sentId !== null) {
    return sendTask(res, sentId, req.user.groupId, 201)
  }

  const badFlag = findBadFlag({ hasOptions, requiresComment, membersAddOptions })
  if (badFlag) {
    return res.status(400).json({ error: `${badFlag} must be true or false.` })
  }

  if (membersAddOptions && !hasOptions) {
    return res.status(400).json({ error: OPTIONS_ONLY })
  }

  if (hasOptions && !isListOfOptions(options, membersAddOptions)) {
    return res.status(400).json({
      error: membersAddOptions
        ? 'options must be a list of { label, points }.'
        : 'hasOptions is true, so options must be a list of at least one { label, points }.',
    })
  }

  // Each option is compared with the new ones before it in the list.
  if (hasOptions) {
    options.forEach((opt, index) => {
      const earlier = options.slice(0, index).map(({ label }) => ({ label }))
      checkLabelIsFree(opt.label, earlier)
    })
  }

  if (!hasOptions && (basePoints === undefined || basePoints === null)) {
    return res.status(400).json({
      error: 'The chore needs points, or options with points.',
    })
  }

  // Not sent or null means "no category". Every other value is checked,
  // also 0, false and "": they are not a category.
  const categorySent = categoryId !== undefined && categoryId !== null
  if (categorySent && !(await categoryInGroup(categoryId, req.user.groupId))) {
    return res.status(400).json({ error: 'Category not found.' })
  }

  // One transaction, so a task is never saved without its options.
  const save = sequelize.transaction(async (t) => {
    const task = await Task.create(
      {
        name,
        description,
        categoryId,
        // On a chore with options: the points of an option a member adds,
        // and of a log with no option.
        basePoints: hasOptions ? (basePoints ?? 0) : basePoints,
        priority,
        hasOptions: !!hasOptions,
        requiresComment: !!requiresComment,
        membersAddOptions: !!membersAddOptions,
        groupId: req.user.groupId,
        createdByUserId: req.user.id,
        requestId,
      },
      { transaction: t },
    )

    if (hasOptions) {
      // One at a time, in order: their ids decide the order they are shown in.
      for (const opt of options) {
        await TaskOption.create(
          { taskId: task.id, label: opt.label, points: opt.points },
          { transaction: t },
        )
      }
    }

    return task.id
  })
  const taskId = await save.catch((error) => {
    // Two tries with one id at the same moment: the other one was first.
    if (error instanceof UniqueConstraintError) {
      return findSentTaskId(req.user, requestId)
    }
    throw error
  })

  await sendTask(res, taskId, req.user.groupId, 201)
}

// GET /api/tasks
// All group members.
async function listTasks(req, res) {
  const tasks = await Task.findAll({
    where: { groupId: req.user.groupId, isActive: true },
    include: [optionsInclude, categoryInclude, groupInclude],
    order: [[categoryInclude, 'name', 'ASC'], ['name', 'ASC'], optionsOrder],
  })

  res.json({ tasks: await withLastLogs(tasks) })
}

// GET /api/tasks/archived
// Admin only. The "archive view" where reactivate / permanent delete happen.
async function listArchivedTasks(req, res) {
  const tasks = await Task.findAll({
    where: { groupId: req.user.groupId, isActive: false },
    include: [optionsInclude, categoryInclude],
    order: [['updatedAt', 'DESC'], optionsOrder],
  })

  res.json({ tasks })
}

// PATCH /api/tasks/:id
// Admin only. Edits in place: the task keeps its id and its completions.
// New points or priority also change the points of past completions.
// Options are edited through their own routes (controllers/taskOption.js).
async function updateTask(req, res) {
  const { categoryId, requiresComment, membersAddOptions } = req.body

  // Under the household lock, like every change to an option: the last name
  // can't go at the moment this makes the list fixed.
  const task = await sequelize.transaction(async (transaction) => {
    await lockGroup(req.user.groupId, transaction)
    const task = await findInGroup(req.params.id, req.user.groupId, { transaction })
    if (!task) {
      throw new AppError(404, 'This chore is gone already.')
    }

    // null removes the category. Every other value is checked, also 0, false and "".
    const categorySent = categoryId !== undefined && categoryId !== null
    if (categorySent && !(await categoryInGroup(categoryId, req.user.groupId))) {
      throw new AppError(400, 'Category not found.')
    }

    const badFlag = findBadFlag({ requiresComment, membersAddOptions })
    if (badFlag) {
      throw new AppError(400, `${badFlag} must be true or false.`)
    }

    if (membersAddOptions && !task.hasOptions) {
      throw new AppError(400, OPTIONS_ONLY)
    }

    const becomesFixed = membersAddOptions === false && task.hasOptions
    if (becomesFixed && !(await hasActiveOption(task.id, transaction))) {
      throw new AppError(400, LIST_NEEDS_A_NAME)
    }

    EDITABLE_FIELDS.forEach((field) => {
      if (req.body[field] !== undefined) {
        task[field] = req.body[field]
      }
    })
    return task.save({ transaction })
  })

  await sendTask(res, task.id, req.user.groupId)
}

// PATCH /api/tasks/:id/archive
// Admin only. Soft delete. Reactivate undoes it.
async function archiveTask(req, res) {
  const task = await findInGroup(req.params.id, req.user.groupId)

  if (!task) {
    return res.status(404).json({ error: 'This chore is gone already.' })
  }

  task.isActive = false
  await task.save()

  await sendTask(res, task.id, req.user.groupId)
}

// PATCH /api/tasks/:id/reactivate
// Admin only.
async function reactivateTask(req, res) {
  const task = await findInGroup(req.params.id, req.user.groupId)

  if (!task) {
    return res.status(404).json({ error: 'This chore is gone already.' })
  }

  task.isActive = true
  await task.save()

  await sendTask(res, task.id, req.user.groupId)
}

// DELETE /api/tasks/:id
// Owner only, because it deletes the task's history. Only allowed on already-archived tasks. Requires the task's
// exact name typed as confirmation in the body.
async function deleteTask(req, res) {
  // Check and delete under a row lock: a "Bring back" at the same moment
  // either comes first, so this check refuses, or waits and finds no task.
  const task = await sequelize.transaction(async (transaction) => {
    const task = await findInGroup(req.params.id, req.user.groupId, {
      lock: true,
      transaction,
    })
    if (!task) {
      throw new AppError(404, 'This chore is gone already.')
    }
    if (task.isActive) {
      throw new AppError(400, 'Task must be archived before it can be permanently deleted.')
    }
    if (req.body.confirmName !== task.name) {
      throw new AppError(400, 'Confirmation name does not match task name.')
    }
    await task.destroy({ transaction }) // cascades to TaskOptions and TaskCompletions
    return task
  })

  res.json({ message: `"${task.name}" has been permanently deleted.` })
}

module.exports = {
  createTask,
  listTasks,
  listArchivedTasks,
  updateTask,
  archiveTask,
  reactivateTask,
  deleteTask,
}
