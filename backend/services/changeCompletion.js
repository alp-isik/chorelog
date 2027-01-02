// Correcting a log, moving it to another day, and removing one or several. Making one is in
// completion.js.

const { ForeignKeyConstraintError } = require('sequelize')
const { TaskCompletion } = require('../models')
const AppError = require('../utils/AppError')
const { isAdminRole } = require('../utils/roles')
const { parseId } = require('../utils/wholeNumber')
const { JUST_DELETED, answerFor, findActiveTask, refuseFullDay } = require('./completion')
const { completionIncludes } = require('./completionList')
const { findGroup } = require('./findGroup')
const { readLogChanges, readNewDay } = require('./logInput')

const DAY_MS = 24 * 60 * 60 * 1000
// How long a log can be removed or moved to another day, and how long the rest of it can be corrected.
const REMOVE_DAYS = 30
const CHANGE_DAYS = 1
const MAX_REMOVED_AT_ONCE = 200

async function findCompletion(currentUser, completionId) {
  const completion = await TaskCompletion.findOne({
    where: { id: completionId },
    include: completionIncludes(currentUser.groupId),
  })
  if (!completion) {
    throw new AppError(404, 'This log is gone already.')
  }
  return completion
}

// createdAt, not completedAt: a log for an earlier day is new too. what: "removed" or "changed".
function checkIsYoung(completion, days, what) {
  const age = Date.now() - completion.createdAt.getTime()
  if (age > days * DAY_MS) {
    const limit = days === 1 ? 'one day' : `${days} days`
    throw new AppError(400, `A log can only be ${what} for ${limit} after it was made.`)
  }
}

// The new values of a log. Its day can change as long as it can be removed. A dish, an amount or a
// note is for the sheet that just made the log, so only for one day.
async function readChanges(currentUser, completion, input) {
  if (input.day === undefined) {
    checkIsYoung(completion, CHANGE_DAYS, 'changed')
    const task = await findActiveTask(currentUser.groupId, completion.taskId)
    return readLogChanges(task, input)
  }

  if (Object.keys(input).length > 1) {
    throw new AppError(400, 'Send day with no other field.')
  }
  checkIsYoung(completion, REMOVE_DAYS, 'changed')
  const { timeZone } = await findGroup(currentUser.groupId)
  return { completedAt: readNewDay(completion, input.day, timeZone) }
}

// Only your own: an admin can remove the log of somebody else, but not write in it.
async function changeCompletion(currentUser, completionId, input) {
  const completion = await findCompletion(currentUser, completionId)
  if (completion.userId !== currentUser.id) {
    throw new AppError(403, 'You can only change your own logs.')
  }

  const changes = await readChanges(currentUser, completion, input)
  if (changes.completedAt) {
    const { timeZone } = await findGroup(currentUser.groupId)
    await refuseFullDay(currentUser, changes.completedAt, timeZone, completion.id)
  }
  try {
    await completion.update(changes)
  } catch (error) {
    // Someone deleted the option just before the write.
    if (error instanceof ForeignKeyConstraintError) {
      throw new AppError(404, JUST_DELETED)
    }
    throw error
  }
  // Somebody can have removed it in between: then there is nothing to read.
  const changed = await findCompletion(currentUser, completionId)
  return answerFor(currentUser, changed)
}

// The person who logged it, or an admin, can remove a log for 30 days.
function checkCanRemove(currentUser, completion) {
  const isOwnLog = completion.userId === currentUser.id
  if (!isOwnLog && !isAdminRole(currentUser.role)) {
    throw new AppError(403, 'You can only remove your own logs.')
  }

  checkIsYoung(completion, REMOVE_DAYS, 'removed')
}

async function deleteCompletion(currentUser, completionId) {
  const completion = await findCompletion(currentUser, completionId)
  checkCanRemove(currentUser, completion)
  await completion.destroy()
}

function readLogIds(ids) {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new AppError(400, 'ids must be a list with at least one log.')
  }
  if (ids.length > MAX_REMOVED_AT_ONCE) {
    throw new AppError(400, `You can remove at most ${MAX_REMOVED_AT_ONCE} logs at once.`)
  }
  return ids.map(parseId)
}

// Removes all of them or none. One that is gone already is no error, so a second try after a lost
// answer works. A log of another household counts as gone too: the answer never says that it exists.
async function deleteCompletions(currentUser, input) {
  const completions = await TaskCompletion.findAll({
    where: { id: readLogIds(input.ids) },
    include: completionIncludes(currentUser.groupId),
  })
  for (const completion of completions) {
    checkCanRemove(currentUser, completion)
  }

  // One statement, so it can't stop halfway.
  await TaskCompletion.destroy({ where: { id: completions.map(({ id }) => id) } })
}

module.exports = { changeCompletion, deleteCompletion, deleteCompletions }
