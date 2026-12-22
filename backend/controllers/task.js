const { UniqueConstraintError } = require('sequelize')
const { sequelize, Group, Task, TaskOption, Category } = require('../models')
const { lockGroup } = require('../services/groupLocks')
const { sortUnderKinds } = require('../services/dinnerKinds')
const { withLastLogs } = require('../services/lastLogs')
const { toTaskResponse } = require('../services/points')
const { toWholeNumber } = require('../utils/wholeNumber')
const { checkLabelIsFree, LIST_NEEDS_A_NAME } = require('../utils/optionLabels')
const AppError = require('../utils/AppError')

// A task can only use a category from the user's own group. The id must be
// a whole number (12 or "12"): MySQL would read "12abc" as 12.
async function categoryInGroup(categoryId, groupId, transaction) {
  if (toWholeNumber(categoryId) === null) {
    return false
  }

  const category = await Category.findOne({
    where: { id: categoryId, groupId },
    transaction,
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

// Throws a 404 when the task is not there, or is in another group.
async function findInGroup(id, groupId, options = {}) {
  const task = await Task.findOne({ where: { id, groupId }, ...options })
  if (!task) {
    throw new AppError(404, 'This chore is gone already.')
  }
  return task
}

// Options are sorted by id: the order they were created in.
const optionsInclude = { model: TaskOption, as: 'options' }
const optionsOrder = [{ model: TaskOption, as: 'options' }, 'id', 'ASC']
const categoryInclude = { model: Category, as: 'category' }
// The household's time zone, to know when today starts.
const groupInclude = { model: Group, as: 'group', attributes: ['timeZone'] }

// Every task answer has the same shape: the task with its options and its
// category, like the list (which also says when each was last logged). Read
// again after the change: a task deleted at the same moment is gone, so 404.
async function sendTask(res, id, groupId, status = 200) {
  const task = await findInGroup(id, groupId, {
    include: [optionsInclude, categoryInclude],
    order: [optionsOrder],
  })
  res.status(status).json({ task: toTaskResponse(task) })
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
// which may be empty only when membersAddOptions is true. withKinds: true gives such
// a chore the kinds of dinner, with the options under them.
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
    withKinds,
    requestId,
  } = req.body

  const sentId = await findSentTaskId(req.user, requestId)
  if (sentId !== null) {
    return sendTask(res, sentId, req.user.groupId, 201)
  }

  const badFlag = findBadFlag({ hasOptions, requiresComment, membersAddOptions, withKinds })
  if (badFlag) {
    return res.status(400).json({ error: `${badFlag} must be true or false.` })
  }

  if (membersAddOptions && !hasOptions) {
    return res.status(400).json({ error: OPTIONS_ONLY })
  }

  if (withKinds && !membersAddOptions) {
    return res.status(400).json({ error: 'Only a chore where members add options can have kinds.' })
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
    if (withKinds) {
      await sortUnderKinds(task, t)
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

  res.json({ tasks: tasks.map(toTaskResponse) })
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

    // null removes the category. Every other value is checked, also 0, false and "".
    const categorySent = categoryId !== undefined && categoryId !== null
    if (categorySent && !(await categoryInGroup(categoryId, req.user.groupId, transaction))) {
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
  task.isActive = false
  await task.save()

  await sendTask(res, task.id, req.user.groupId)
}

// PATCH /api/tasks/:id/reactivate
// Admin only.
async function reactivateTask(req, res) {
  const task = await findInGroup(req.params.id, req.user.groupId)
  task.isActive = true
  await task.save()

  await sendTask(res, task.id, req.user.groupId)
}

// DELETE /api/tasks/:id
// Owner only, because it deletes the task's history. Only an archived task can
// go, and the body must have its exact name as confirmName.
async function deleteTask(req, res) {
  // Check and delete under a row lock: a "Bring back" at the same moment
  // either comes first, so this check refuses, or waits and finds no task.
  const task = await sequelize.transaction(async (transaction) => {
    const task = await findInGroup(req.params.id, req.user.groupId, {
      lock: true,
      transaction,
    })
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
