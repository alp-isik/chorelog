const { sequelize, Task, TaskOption, TaskCompletion } = require('../models')
const { findOther, hasKinds, isKind, kindForLabel, moveUnder } = require('../services/dinnerKinds')
const { lockGroup } = require('../services/groupLocks')
const { optionPoints, pointsFields, toOptionResponse } = require('../services/points')
const AppError = require('../utils/AppError')
const { checkLabelIsFree, isSameLabel, LIST_NEEDS_A_NAME } = require('../utils/optionLabels')
const { isAdminRole } = require('../utils/roles')
const { toWholeNumber } = require('../utils/wholeNumber')

const ADMIN_ADDS_KINDS = 'Only an admin can add a kind.'

// Options can only be changed on a task in the user's own group.
async function findTask(taskId, groupId, transaction) {
  const task = await Task.findOne({
    where: { id: taskId, groupId },
    transaction,
  })

  if (!task) {
    throw new AppError(404, 'This chore is gone already.')
  }

  return task
}

function findOption(optionId, options) {
  const option = options.find((opt) => opt.id === Number(optionId))
  if (!option) {
    throw new AppError(404, 'This name is gone from the list already.')
  }
  return option
}

// kind: the one the option is under, or none.
function answerOf(option, task, kind) {
  return toOptionResponse(task, { ...option.toJSON(), parent: kind })
}

// Every change to an option runs in a transaction that first locks the
// household row, like the member changes in services/members.js. Two at the
// same time then run one after the other, so the second one sees what the
// first one saved. Logs never lock the household, so they don't wait.

// A member may add an option only to a chore that allows it (membersAddOptions), or
// that has no list yet, and only without points. An admin may add to any chore, with
// points.
function checkMayAdd(user, task, points) {
  if (isAdminRole(user.role)) {
    return
  }
  if (task.hasOptions && !task.membersAddOptions) {
    throw new AppError(403, 'Only an admin can add to this list.')
  }
  if (points !== undefined) {
    throw new AppError(403, 'Only an admin can set the points of an option.')
  }
}

// The columns for the points of an option. Only where members add options can one
// follow the chore: a fixed list has its own points for each name.
// kind: the one it is under, or null. points: undefined or null for "follows".
function newPoints(task, kind, points) {
  if (!task.membersAddOptions) {
    return { points: points === undefined ? task.basePoints : points, followsPoints: false }
  }
  return pointsFields(points, kind ? optionPoints(task, kind) : task.basePoints)
}

// The kind with this id, for a dish that goes under it.
function findKind(parentId, options) {
  const id = toWholeNumber(parentId)
  const kind = options.find((option) => option.id === id)
  if (!kind || !isKind(kind) || !hasKinds(options)) {
    throw new AppError(400, 'That kind is not on the list of this chore.')
  }
  return kind
}

// Where a new option goes: under a kind, or null for the top of the list. On a chore
// with kinds, parentId is the id of one, null makes a new kind, and not sent lets the
// words of the label pick.
function pickKind(user, { label, parentId }, options) {
  if (parentId !== undefined && parentId !== null) {
    return findKind(parentId, options)
  }
  if (!hasKinds(options)) {
    return null
  }
  if (parentId === undefined) {
    return kindForLabel(String(label ?? ''), options)
  }
  if (!isAdminRole(user.role)) {
    throw new AppError(403, ADMIN_ADDS_KINDS)
  }
  return null
}

// Brings an archived option back, for a person who adds its name again. It keeps its
// logs, and its points when none are sent. A kind stays a kind.
function bringBack(user, task, option, kind, points, options) {
  const isOldKind = hasKinds(options) && option.parentId === null
  if (isOldKind && !isAdminRole(user.role)) {
    throw new AppError(403, ADMIN_ADDS_KINDS)
  }
  option.isActive = true
  if (kind && !isOldKind) {
    moveUnder(task, option, kind, options)
  }
  if (points !== undefined) {
    option.set(newPoints(task, kind, points))
  }
}

// POST /api/tasks/:id/options
// Admins, and members on a chore with membersAddOptions or with no list. Points not
// sent: the option follows those of its kind or the chore. The first name gives a chore
// without a list one that everyone may add to. The name must differ from the task's
// other options, and a name that was removed comes back.
async function addOption(req, res) {
  const { label, points } = req.body
  const { option, task, kind } = await sequelize.transaction(async (t) => {
    await lockGroup(req.user.groupId, t)
    const task = await findTask(req.params.id, req.user.groupId, t)
    checkMayAdd(req.user, task, points)
    const options = await TaskOption.findAll({
      where: { taskId: task.id },
      transaction: t,
    })
    const kind = pickKind(req.user, req.body, options)

    const archived = options.find((option) => !option.isActive && isSameLabel(option.label, label))
    if (archived) {
      bringBack(req.user, task, archived, kind, points, options)
      await archived.save({ transaction: t })
      const parent = options.find((other) => other.id === archived.parentId)
      return { option: archived, task, kind: parent }
    }

    checkLabelIsFree(label, options)
    if (!task.hasOptions) {
      await task.update({ hasOptions: true, membersAddOptions: true }, { transaction: t })
    }
    const option = await TaskOption.create(
      {
        taskId: task.id,
        label,
        parentId: kind?.id ?? null,
        ...newPoints(task, kind, points),
      },
      { transaction: t },
    )
    return { option, task, kind }
  })

  res.status(201).json({ option: answerOf(option, task, kind) })
}

// PATCH /api/tasks/:id/options/:optionId
// Admin only. Change the label or the points (null: the same as its kind or the
// chore), move a dish to another kind (parentId), or bring an archived option back
// with isActive: true. A new name must differ from the task's other options.
async function updateOption(req, res) {
  const { label, points, parentId, isActive } = req.body
  // Archiving goes through the delete route, which checks the rules.
  if (isActive !== undefined && isActive !== true) {
    throw new AppError(
      400,
      'isActive can only be set to true here. Use DELETE to archive an option.',
    )
  }

  const { option, task, kind } = await sequelize.transaction(async (t) => {
    await lockGroup(req.user.groupId, t)
    const task = await findTask(req.params.id, req.user.groupId, t)
    const options = await TaskOption.findAll({
      where: { taskId: task.id },
      transaction: t,
    })
    const option = findOption(req.params.optionId, options)

    if (label !== undefined) {
      const otherOptions = options.filter((opt) => opt.id !== option.id)
      checkLabelIsFree(label, otherOptions)
      option.label = label
    }
    if (parentId !== undefined) {
      if (option.parentId === null) {
        throw new AppError(400, 'Only a name under a kind can move to another kind.')
      }
      moveUnder(task, option, findKind(parentId, options), options)
    }
    const kind = options.find((opt) => opt.id === option.parentId)
    if (points !== undefined) {
      option.set(newPoints(task, kind, points))
    }
    if (isActive === true) {
      option.isActive = true
    }

    await option.save({ transaction: t })
    return { option, task, kind }
  })

  res.json({ option: answerOf(option, task, kind) })
}

// DELETE /api/tasks/:id/options/:optionId
// Admin only. An option that was never logged is really deleted. One that
// has been logged is archived instead, because its completions need it for
// their points. The task must keep at least one active option, unless
// members add options: such a chore may have none, like at its start.
// The dishes of a removed kind go to Other, which always stays.
async function deleteOption(req, res) {
  const result = await sequelize.transaction(async (t) => {
    await lockGroup(req.user.groupId, t)
    // This waits for a log that is being saved with one of these options.
    // Keep it before the first read without a lock: that one fixes what the
    // transaction sees, and the count below would miss the log.
    const options = await TaskOption.findAll({
      where: { taskId: req.params.id },
      lock: true,
      transaction: t,
    })
    const task = await findTask(req.params.id, req.user.groupId, t)
    const option = findOption(req.params.optionId, options)
    const other = findOther(options)
    if (option === other) {
      throw new AppError(400, `"${option.label}" stays: names go there when their kind is removed.`)
    }

    const otherActiveOptions = options.filter((opt) => opt.isActive && opt.id !== option.id)
    if (otherActiveOptions.length === 0 && !task.membersAddOptions) {
      throw new AppError(400, LIST_NEEDS_A_NAME)
    }

    for (const dish of options.filter((opt) => opt.parentId === option.id)) {
      moveUnder(task, dish, other, options)
      await dish.save({ transaction: t })
    }

    const timesLogged = await TaskCompletion.count({
      where: { selectedOptionId: option.id },
      transaction: t,
    })

    if (timesLogged > 0) {
      option.isActive = false
      await option.save({ transaction: t })
      const kind = options.find((opt) => opt.id === option.parentId)
      return { option: answerOf(option, task, kind), archived: true }
    }

    await option.destroy({ transaction: t })
    return { option, archived: false }
  })

  if (result.archived) {
    return res.json({
      message: `"${result.option.label}" has been archived. Its logged completions are kept.`,
      option: result.option,
    })
  }

  res.json({ message: `"${result.option.label}" has been deleted.` })
}

module.exports = { addOption, updateOption, deleteOption }
