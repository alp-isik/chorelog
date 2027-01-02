// The options of a chore: adding, changing and removing them. On a dinner, an option is a kind
// (Pasta) or a dish under one (Carbonara): dinnerKinds.js.
//
// Every change runs under the household lock (groupLocks.js). Logs never lock the household, so
// they don't wait.

const { hasIdeas } = require('../data/choreIdeas')
const { sequelize, TaskOption, TaskCompletion } = require('../models')
const AppError = require('../utils/AppError')
const { checkLabelIsFree, isSameLabel, LIST_NEEDS_A_NAME } = require('../utils/optionLabels')
const { isAdminRole } = require('../utils/roles')
const { toWholeNumber } = require('../utils/wholeNumber')
const { checkListLength, checkRoomForNames } = require('./choreLimits')
const {
  findOtherKind,
  hasKinds,
  isKind,
  kindForLabel,
  kindOf,
  moveUnder,
} = require('./dinnerKinds')
const { lockActor, lockAsAdmin, lockOwnGroup } = require('./groupLocks')
const { optionPoints, pointsColumns, toOptionResponse } = require('./points')
const { findTaskInGroup } = require('./readTasks')

// options: here and below, all options of the chore, also the archived ones.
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

function checkMayAddKind(user) {
  if (!isAdminRole(user.role)) {
    throw new AppError(403, 'Only an admin can add a kind.')
  }
}

// Returns the label as it is saved, or throws the error of the model. Before anything else
// reads it: the words of a dish pick its kind.
async function checkLabel(label) {
  const option = TaskOption.build({ label })
  await option.validate({ fields: ['label'] })
  return option.label
}

function countActive(options) {
  return options.filter((option) => option.isActive).length
}

// The columns for the points of an option. Only where members add options can one
// follow the chore: a fixed list has its own points for each option.
// kind: the one it is under, or none. points: undefined or null for "follows".
function newPoints(task, kind, points) {
  if (!task.membersAddOptions) {
    return { points: points === undefined ? task.basePoints : points, followsPoints: false }
  }
  return pointsColumns(points, kind ? optionPoints(task, kind) : task.basePoints)
}

// The kind that a request names by its id.
function findKind(parentId, options) {
  const id = toWholeNumber(parentId)
  const kind = options.find((option) => option.id === id)
  if (!kind || !isKind(kind) || !hasKinds(options)) {
    throw new AppError(400, 'That kind is not on the list of this chore.')
  }
  return kind
}

// The kind that a new option goes under, or null for the top of the list. parentId:
// - the id of a kind: under that one.
// - not sent: the words of the label pick the kind.
// - null: at the top, as a new kind.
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
  checkMayAddKind(user)
  return null
}

// Brings an archived option back, when a person adds its name again. It keeps its logs, and
// its points when none are sent. A kind comes back as a kind, and a dish goes under
// pickedKind, or stays where it was when that is null.
function bringBack(user, task, option, pickedKind, points, options) {
  const wasKind = hasKinds(options) && option.parentId === null
  if (wasKind) {
    checkMayAddKind(user)
  } else if (pickedKind) {
    moveUnder(task, option, pickedKind, options)
  }
  if (points !== undefined) {
    option.set(newPoints(task, kindOf(option, options), points))
  }
  option.isActive = true
}

// Points not sent: the option follows those of its kind or the chore. The first option gives
// a chore without a list one that everyone may add to. The label must differ from the
// other options, and the label of an archived one brings that one back.
async function addOption(currentUser, taskId, input) {
  const { points, parentId } = input
  return sequelize.transaction(async (transaction) => {
    const group = await lockOwnGroup(currentUser, transaction)
    const actor = await lockActor(currentUser, group.id, transaction, transaction.LOCK.SHARE)
    const task = await findTaskInGroup(taskId, group.id, { transaction })
    // A phone can still show a chore that an admin archived a moment ago.
    if (!task.isActive) {
      throw new AppError(404, 'This chore is not on the list any more.')
    }
    checkMayAdd(actor, task, points)
    const label = await checkLabel(input.label)
    const options = await TaskOption.findAll({
      where: { taskId: task.id },
      transaction,
    })
    const kind = pickKind(actor, label, parentId, options)

    const archived = options.find((option) => !option.isActive && isSameLabel(option.label, label))
    if (archived) {
      checkListLength(countActive(options) + 1)
      bringBack(actor, task, archived, kind, points, options)
      await archived.save({ transaction })
      return answerOf(archived, task, kindOf(archived, options))
    }

    checkLabelIsFree(label, options)
    checkListLength(countActive(options) + 1)
    await checkRoomForNames(group.id, 1, transaction)
    // Before newPoints, which reads membersAddOptions.
    if (!task.hasOptions) {
      await task.update({ hasOptions: true, membersAddOptions: true }, { transaction })
    }
    const option = await TaskOption.create(
      {
        taskId: task.id,
        label,
        parentId: kind?.id ?? null,
        ...newPoints(task, kind, points),
      },
      { transaction },
    )
    return answerOf(option, task, kind)
  })
}

// Changes the label or the points (null: the same as its kind or the chore), moves a
// dish to another kind (parentId), or brings an archived option back with isActive:
// true. A new label must differ from the other options.
async function updateOption(currentUser, taskId, optionId, input) {
  const { label, points, parentId, isActive } = input
  // Archiving goes through the delete route, which checks the rules.
  if (isActive !== undefined && isActive !== true) {
    throw new AppError(
      400,
      'isActive can only be set to true here. Use DELETE to archive an option.',
    )
  }

  return sequelize.transaction(async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    const task = await findTaskInGroup(taskId, currentUser.groupId, { transaction })
    const options = await TaskOption.findAll({
      where: { taskId: task.id },
      transaction,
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

    await option.save({ transaction })
    return answerOf(option, task, kind)
  })
}

// An option that was never logged is really deleted. One that was logged is archived, because
// its logs need it for their points. A fixed list keeps at least one active option. When not
// even an archived one is left, the chore has no list any more: the first one was a mistake.
// The dishes of a removed kind go to Other, which always stays.
// Returns { option, archived }.
async function deleteOption(currentUser, taskId, optionId) {
  return sequelize.transaction(async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    // This waits for a log that is being saved with one of these options.
    // Keep it before the first read without a lock: from that read on, the transaction sees the
    // data as it was then, and the count below would miss the log.
    const options = await TaskOption.findAll({
      where: { taskId },
      lock: true,
      transaction,
    })
    const task = await findTaskInGroup(taskId, currentUser.groupId, { transaction })
    const option = findOption(optionId, options)
    const otherKind = findOtherKind(options)
    if (option === otherKind) {
      throw new AppError(400, `"${option.label}" stays: names go there when their kind is removed.`)
    }

    const othersStay = options.some((opt) => opt.isActive && opt.id !== option.id)
    if (!othersStay && !task.membersAddOptions) {
      throw new AppError(400, LIST_NEEDS_A_NAME)
    }

    for (const dish of options.filter((opt) => opt.parentId === option.id)) {
      moveUnder(task, dish, otherKind, options)
      await dish.save({ transaction })
    }

    const timesLogged = await TaskCompletion.count({
      where: { selectedOptionId: option.id },
      transaction,
    })

    if (timesLogged > 0) {
      option.isActive = false
      await option.save({ transaction })
      return { option: answerOf(option, task, kindOf(option, options)), archived: true }
    }

    await option.destroy({ transaction })
    if (options.length === 1) {
      await task.update({ hasOptions: false, membersAddOptions: false }, { transaction })
    }
    return { option, archived: false }
  })
}

module.exports = { addOption, updateOption, deleteOption }
