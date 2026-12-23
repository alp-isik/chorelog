// The options of a chore: adding, changing and removing the names on its list.
//
// Every change to an option runs in a transaction that first locks the
// household row, like the member changes in members.js. Two at the
// same time then run one after the other, so the second one sees what the
// first one saved. Logs never lock the household, so they don't wait.

const { hasIdeas } = require('../data/choreIdeas')
const { sequelize, TaskOption, TaskCompletion } = require('../models')
const AppError = require('../utils/AppError')
const { checkLabelIsFree, isSameLabel, LIST_NEEDS_A_NAME } = require('../utils/optionLabels')
const { isAdminRole } = require('../utils/roles')
const { toWholeNumber } = require('../utils/wholeNumber')
const { checkListLength, checkRoomForNames } = require('./choreLimits')
const { findOther, hasKinds, isKind, kindForLabel, kindOf, moveUnder } = require('./dinnerKinds')
const { lockActor, lockAsAdmin, lockGroup } = require('./groupLocks')
const { optionPoints, pointsFields, toOptionResponse } = require('./points')
const { findInGroup } = require('./task')

const ADMIN_ADDS_KINDS = 'Only an admin can add a kind.'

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

// A member may add an option only to a chore that allows it (membersAddOptions), and only
// without points. The first one of a chore without a list only where the app has ideas for
// it, like the gym. An admin may add to any chore, with points.
function checkMayAdd(user, task, points) {
  if (isAdminRole(user.role)) {
    return
  }
  if (task.hasOptions && !task.membersAddOptions) {
    throw new AppError(403, 'Only an admin can add to this list.')
  }
  if (!task.hasOptions && !hasIdeas(task.name)) {
    throw new AppError(403, 'Only an admin can start a list on this chore.')
  }
  if (points !== undefined) {
    throw new AppError(403, 'Only an admin can set the points of an option.')
  }
}

// The label as it is saved, or the error of the model. Before anything else reads it: the
// words of a dish pick its kind.
async function checkLabel(label) {
  const option = TaskOption.build({ label })
  await option.validate({ fields: ['label'] })
  return option.label
}

function countActive(options) {
  return options.filter((option) => option.isActive).length
}

// The columns for the points of an option. Only where members add options can one
// follow the chore: a fixed list has its own points for each name.
// kind: the one it is under, or none. points: undefined or null for "follows".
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
function pickKind(user, label, parentId, options) {
  if (parentId !== undefined && parentId !== null) {
    return findKind(parentId, options)
  }
  if (!hasKinds(options)) {
    return null
  }
  if (parentId === undefined) {
    return kindForLabel(label, options)
  }
  if (!isAdminRole(user.role)) {
    throw new AppError(403, ADMIN_ADDS_KINDS)
  }
  return null
}

// Brings an archived option back, for a person who adds its name again. It keeps its
// logs, and its points when none are sent. A kind stays a kind. kind: where the new name
// would go, or null.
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
    option.set(newPoints(task, kindOf(option, options), points))
  }
}

// Points not sent: the option follows those of its kind or the chore. The first name
// gives a chore without a list one that everyone may add to. The name must differ from
// the task's other options, and a name that was removed comes back.
async function addOption(currentUser, taskId, input) {
  const { points, parentId } = input
  return sequelize.transaction(async (t) => {
    const group = await lockGroup(currentUser.groupId, t)
    const actor = await lockActor(currentUser, group.id, t, t.LOCK.SHARE)
    const task = await findInGroup(taskId, group.id, { transaction: t })
    // A phone can still show a chore that an admin archived a moment ago.
    if (!task.isActive) {
      throw new AppError(404, 'This chore is not on the list any more.')
    }
    checkMayAdd(actor, task, points)
    const label = await checkLabel(input.label)
    const options = await TaskOption.findAll({
      where: { taskId: task.id },
      transaction: t,
    })
    const kind = pickKind(actor, label, parentId, options)

    const archived = options.find((option) => !option.isActive && isSameLabel(option.label, label))
    if (archived) {
      checkListLength(countActive(options) + 1)
      bringBack(actor, task, archived, kind, points, options)
      await archived.save({ transaction: t })
      return answerOf(archived, task, kindOf(archived, options))
    }

    checkLabelIsFree(label, options)
    checkListLength(countActive(options) + 1)
    await checkRoomForNames(group.id, 1, t)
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
    return answerOf(option, task, kind)
  })
}

// Changes the label or the points (null: the same as its kind or the chore), moves a
// dish to another kind (parentId), or brings an archived option back with isActive:
// true. A new name must differ from the task's other options.
async function updateOption(currentUser, taskId, optionId, input) {
  const { label, points, parentId, isActive } = input
  // Archiving goes through the delete route, which checks the rules.
  if (isActive !== undefined && isActive !== true) {
    throw new AppError(
      400,
      'isActive can only be set to true here. Use DELETE to archive an option.',
    )
  }

  return sequelize.transaction(async (t) => {
    await lockAsAdmin(currentUser, t)
    const task = await findInGroup(taskId, currentUser.groupId, { transaction: t })
    const options = await TaskOption.findAll({
      where: { taskId: task.id },
      transaction: t,
    })
    const option = findOption(optionId, options)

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
    const kind = kindOf(option, options)
    if (points !== undefined) {
      option.set(newPoints(task, kind, points))
    }
    if (isActive === true && !option.isActive) {
      checkListLength(countActive(options) + 1)
      option.isActive = true
    }

    await option.save({ transaction: t })
    return answerOf(option, task, kind)
  })
}

// An option that was never logged is really deleted. One that has been
// logged is archived instead, because its completions need it for their
// points. The task must keep at least one active option, unless members
// add options: such a chore may have none, like at its start. When not even an
// archived one is left, the task has no list any more and logs with one tap:
// the first name was a mistake. The dishes of a removed kind go to Other,
// which always stays.
// Returns { option, archived }.
async function deleteOption(currentUser, taskId, optionId) {
  return sequelize.transaction(async (t) => {
    await lockAsAdmin(currentUser, t)
    // This waits for a log that is being saved with one of these options.
    // Keep it before the first read without a lock: that one fixes what the
    // transaction sees, and the count below would miss the log.
    const options = await TaskOption.findAll({
      where: { taskId },
      lock: true,
      transaction: t,
    })
    const task = await findInGroup(taskId, currentUser.groupId, { transaction: t })
    const option = findOption(optionId, options)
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
      return { option: answerOf(option, task, kindOf(option, options)), archived: true }
    }

    await option.destroy({ transaction: t })
    if (options.length === 1) {
      await task.update({ hasOptions: false, membersAddOptions: false }, { transaction: t })
    }
    return { option, archived: false }
  })
}

module.exports = { addOption, updateOption, deleteOption }
