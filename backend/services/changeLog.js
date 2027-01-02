// Correcting a log, moving it to another day, and removing one or several. Making one is in
// log.js.

const { ForeignKeyConstraintError } = require('sequelize')
const { Log } = require('../models')
const AppError = require('../utils/AppError')
const { isAdminRole } = require('../utils/roles')
const { parseId } = require('../utils/wholeNumber')
const { findHousehold } = require('./findHousehold')
const { JUST_DELETED, answerFor, findActiveChore, refuseFullDay } = require('./log')
const { readLogChanges, readNewDay } = require('./logInput')
const { logIncludes } = require('./logList')

const DAY_MS = 24 * 60 * 60 * 1000
// How long a log can be removed or moved to another day, and how long the rest of it can be corrected.
const REMOVE_DAYS = 30
const CHANGE_DAYS = 1
const MAX_REMOVED_AT_ONCE = 200

async function findLog(currentUser, logId) {
  const log = await Log.findOne({
    where: { id: logId },
    include: logIncludes(currentUser.householdId),
  })
  if (!log) {
    throw new AppError(404, 'This log is gone already.')
  }
  return log
}

// createdAt, not doneAt: a log for an earlier day is new too. what: "removed" or "changed".
function checkIsYoung(log, days, what) {
  const age = Date.now() - log.createdAt.getTime()
  if (age > days * DAY_MS) {
    const limit = days === 1 ? 'one day' : `${days} days`
    throw new AppError(400, `A log can only be ${what} for ${limit} after it was made.`)
  }
}

// The new values of a log. Its day can change as long as it can be removed. A dish, an amount or a
// note is for the sheet that just made the log, so only for one day.
async function readChanges(currentUser, log, input) {
  if (input.day === undefined) {
    checkIsYoung(log, CHANGE_DAYS, 'changed')
    const chore = await findActiveChore(currentUser.householdId, log.choreId)
    return readLogChanges(chore, input)
  }

  if (Object.keys(input).length > 1) {
    throw new AppError(400, 'Send day with no other field.')
  }
  checkIsYoung(log, REMOVE_DAYS, 'changed')
  const { timeZone } = await findHousehold(currentUser.householdId)
  return { doneAt: readNewDay(log, input.day, timeZone) }
}

// Only your own: an admin can remove the log of somebody else, but not write in it.
async function changeLog(currentUser, logId, input) {
  const log = await findLog(currentUser, logId)
  if (log.userId !== currentUser.id) {
    throw new AppError(403, 'You can only change your own logs.')
  }

  const changes = await readChanges(currentUser, log, input)
  if (changes.doneAt) {
    const { timeZone } = await findHousehold(currentUser.householdId)
    await refuseFullDay(currentUser, changes.doneAt, timeZone, log.id)
  }
  try {
    await log.update(changes)
  } catch (error) {
    // Someone deleted the option just before the write.
    if (error instanceof ForeignKeyConstraintError) {
      throw new AppError(404, JUST_DELETED)
    }
    throw error
  }
  // Somebody can have removed it in between: then there is nothing to read.
  const changed = await findLog(currentUser, logId)
  return answerFor(currentUser, changed)
}

// The person who logged it, or an admin, can remove a log for 30 days.
function checkCanRemove(currentUser, log) {
  const isOwnLog = log.userId === currentUser.id
  if (!isOwnLog && !isAdminRole(currentUser.role)) {
    throw new AppError(403, 'You can only remove your own logs.')
  }

  checkIsYoung(log, REMOVE_DAYS, 'removed')
}

async function deleteLog(currentUser, logId) {
  const log = await findLog(currentUser, logId)
  checkCanRemove(currentUser, log)
  await log.destroy()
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
async function deleteLogs(currentUser, input) {
  const logs = await Log.findAll({
    where: { id: readLogIds(input.ids) },
    include: logIncludes(currentUser.householdId),
  })
  for (const log of logs) {
    checkCanRemove(currentUser, log)
  }

  // One statement, so it can't stop halfway.
  await Log.destroy({ where: { id: logs.map(({ id }) => id) } })
}

module.exports = { changeLog, deleteLog, deleteLogs }
