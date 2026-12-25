// Logging a chore, and taking a log back.

const { Op, ForeignKeyConstraintError, UniqueConstraintError } = require('sequelize')
const { DateTime } = require('luxon')
const { Task, TaskOption, TaskCompletion } = require('../models')
const AppError = require('../utils/AppError')
const { MAX_QUANTITY } = require('../utils/logPoints')
const { isAdminRole } = require('../utils/roles')
const { toWholeNumber } = require('../utils/wholeNumber')
const { completionIncludes, toResponse } = require('./completionList')
const { findGroup } = require('./findGroup')
const { isRealDay, readPeriod, completedAtWhere } = require('./period')
const { groupInclude } = require('./task')

const DAY_MS = 24 * 60 * 60 * 1000
const JUST_DELETED = 'Someone just deleted this.'

// The picked option, one of the task's own. null, at the task's points, when nothing was
// picked on a task without options, or where members add them. A phone with an old list can
// still send a name that is gone: that is refused, or it would log something else.
function pickOption(task, selectedOptionId) {
  const nothingSent = selectedOptionId === undefined || selectedOptionId === null
  if (nothingSent && (!task.hasOptions || task.membersAddOptions)) {
    return null
  }

  if (!selectedOptionId) {
    throw new AppError(400, 'Pick which one you did.')
  }

  // A number or a text like "5": a frontend <select> sends its value as text.
  const optionId = toWholeNumber(selectedOptionId)
  const option = task.options.find((opt) => opt.id === optionId)
  if (!option) {
    throw new AppError(400, 'That one is not on the list of this chore.')
  }

  if (!option.isActive) {
    throw new AppError(400, `"${option.label}" is archived. Pick another one.`)
  }

  return option
}

// The note, or null for none. A blank one counts as none.
function pickComment(task, comment) {
  const isSent = comment !== undefined && comment !== null
  if (isSent && typeof comment !== 'string') {
    throw new AppError(400, 'The note must be text.')
  }
  if (isSent && comment.trim() !== '') {
    return comment
  }
  if (task.requiresComment) {
    throw new AppError(400, 'This chore needs a note.')
  }
  return null
}

// A number or a text like "2", from 1 to MAX_QUANTITY.
function pickQuantity(quantity) {
  const finalQuantity = toWholeNumber(quantity ?? 1)

  if (finalQuantity === null || finalQuantity < 1 || finalQuantity > MAX_QUANTITY) {
    throw new AppError(
      400,
      `The amount must be a whole number from 1 to ${MAX_QUANTITY}. For more, log it again.`,
    )
  }

  return finalQuantity
}

// An exact moment: a date, a time and a time zone, like
// "2026-09-29T18:30:00Z" or "2026-09-29T20:30+02:00". A date alone is
// refused: the server can't know which day it is where the user is.
// Hours 00-23 and minutes and seconds 00-59: "T24:00" would move to the next day.
const ISO_MOMENT =
  /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,3})?)?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)$/
// A day further back changes the winner of a month that everyone saw, and nobody notices. The
// app has the same number (frontend/src/logsheet/logInput.js).
const LOG_DAYS_BACK = 30
// The first log a script can make.
const EARLIEST_DATE = new Date('2000-01-01T00:00:00Z')
// A phone clock can run a little ahead of the server's, so a time of now can be a
// few seconds in the future here. A time up to this far ahead counts as now.
const CLOCK_AHEAD_MS = 2 * 60 * 1000

// The start of the first day that a log can have, in the household's time zone. Only a script
// that fills a throwaway database sets OLD_LOGS=on, like the one for the README pictures
// (scripts/readmeApi.js), and the tests of older logs.
function firstLogTime(timeZone) {
  if (process.env.OLD_LOGS === 'on') {
    return EARLIEST_DATE
  }
  const today = DateTime.now().setZone(timeZone).startOf('day')
  return today.minus({ days: LOG_DAYS_BACK }).toJSDate()
}

const TOO_FAR_BACK = `You can log a chore at most ${LOG_DAYS_BACK} days back.`

// The time of a log that was sent for now. secondsAgo: a second try says how long ago the first
// tap was. Not a time: the clock of the phone can be wrong.
function pickTapTime(secondsAgo, timeZone) {
  const seconds = toWholeNumber(secondsAgo ?? 0)
  if (seconds === null || seconds < 0) {
    throw new AppError(400, 'The seconds since the tap must be a whole number, 0 or more.')
  }
  const date = new Date(Date.now() - seconds * 1000)
  if (isNaN(date) || date < firstLogTime(timeZone)) {
    throw new AppError(400, TOO_FAR_BACK)
  }
  return date
}

// Optional: set the time for a chore that is being logged late.
// Not sent means now. An empty text or false is refused below.
function pickCompletedAt({ completedAt, secondsAgo }, timeZone) {
  if (completedAt === undefined || completedAt === null) {
    return pickTapTime(secondsAgo, timeZone)
  }

  // The app always sends this shape, so only other API clients see it.
  const notATime =
    'The time must be a real date and time with a time zone, like 2026-09-29T18:30:00Z.'

  // Only text: new Date(5) would be 1970, new Date([2020, 1]) would be 2020.
  if (typeof completedAt !== 'string' || !ISO_MOMENT.test(completedAt)) {
    throw new AppError(400, notATime)
  }

  const date = new Date(completedAt)
  if (isNaN(date) || !isRealDay(completedAt)) {
    throw new AppError(400, notATime)
  }

  const now = new Date()
  if (date < firstLogTime(timeZone)) {
    throw new AppError(400, TOO_FAR_BACK)
  }
  // The app sends no time for today, so this is a client whose clock runs more than 2 minutes
  // fast, or a day that has not started yet.
  if (date.getTime() > now.getTime() + CLOCK_AHEAD_MS) {
    throw new AppError(
      400,
      "That time is ahead of the server's clock. Check the clock on your device.",
    )
  }
  if (date > now) {
    return now
  }
  return date
}

// The log this person sent before with the same requestId: its answer got
// lost, and the app tries again. null when there is none.
async function findSentLog(currentUser, taskId, requestId) {
  if (typeof requestId !== 'string') {
    return null
  }
  return TaskCompletion.findOne({
    where: { userId: currentUser.id, taskId, requestId },
    include: completionIncludes(currentUser.groupId),
  })
}

// With its options, and the time zone of its household.
async function findActiveTask(groupId, taskId) {
  const task = await Task.findOne({
    where: { id: taskId, groupId, isActive: true },
    include: [{ model: TaskOption, as: 'options' }, groupInclude],
  })
  if (!task) {
    throw new AppError(404, 'This chore is not on the list any more.')
  }
  return task
}

// The id of the new log, or null when another try with the same requestId was saved at the
// same moment.
async function writeLog(fields) {
  try {
    const log = await TaskCompletion.create(fields)
    return log.id
  } catch (error) {
    // Someone deleted the task or the option just before the write.
    if (error instanceof ForeignKeyConstraintError) {
      throw new AppError(404, JUST_DELETED)
    }
    if (error instanceof UniqueConstraintError) {
      return null
    }
    throw error
  }
}

// Another log of the same chore on the same day, in the household's time
// zone, or null: the app says "Mia did it too, at 18:20". The last one by
// someone else, else the person's own last one.
async function findSameDayLog(groupId, completion) {
  const group = await findGroup(groupId)
  const day = DateTime.fromJSDate(completion.completedAt, { zone: group.timeZone }).toISODate()
  const others = await TaskCompletion.findAll({
    where: {
      taskId: completion.taskId,
      id: { [Op.ne]: completion.id },
      ...completedAtWhere(readPeriod('range', day, day, group.timeZone)),
    },
    include: completionIncludes(groupId),
    order: [
      ['completedAt', 'DESC'],
      ['id', 'DESC'],
    ],
  })
  const log = others.find((other) => other.userId !== completion.userId) ?? others[0]
  if (!log) {
    return null
  }
  return { user: toResponse(log).user, completedAt: log.completedAt }
}

// { completion, sameDay }: the log, and another one of that day.
async function answerFor(currentUser, completion) {
  return {
    completion: toResponse(completion),
    sameDay: await findSameDayLog(currentUser.groupId, completion),
  }
}

// Any group member can log a completion on any active task in their group.
async function logCompletion(currentUser, taskId, input) {
  return answerFor(currentUser, await saveLog(currentUser, taskId, input))
}

// Was my log saved? The answer that the app did not get, or { completion: null, sameDay: null }.
async function getSentLog(currentUser, taskId, requestId) {
  const completion = await findSentLog(currentUser, taskId, requestId)
  return completion ? answerFor(currentUser, completion) : { completion: null, sameDay: null }
}

// Saves the log, or finds the one this person sent before with the same requestId.
async function saveLog(currentUser, taskId, input) {
  const requestId = input.requestId ?? null
  const sentLog = await findSentLog(currentUser, taskId, requestId)
  if (sentLog) {
    return sentLog
  }

  const task = await findActiveTask(currentUser.groupId, taskId)
  const newId = await writeLog({
    taskId: task.id,
    userId: currentUser.id,
    selectedOptionId: pickOption(task, input.selectedOptionId)?.id ?? null,
    comment: pickComment(task, input.comment),
    quantity: pickQuantity(input.quantity),
    completedAt: pickCompletedAt(input, task.group.timeZone),
    requestId,
  })

  const log =
    newId === null
      ? await findSentLog(currentUser, taskId, requestId)
      : await TaskCompletion.findByPk(newId, { include: completionIncludes(currentUser.groupId) })
  // Someone deleted the task right after the write, and its logs went with it.
  if (!log) {
    throw new AppError(404, JUST_DELETED)
  }
  return log
}

const REMOVE_DAYS = 30

// The person who logged it, or an admin, can remove a log for 30 days. That
// is long enough for a home to find a mistake, like the wrong day, and log it
// again. The history before that stays as it is.
async function deleteCompletion(currentUser, completionId) {
  const completion = await TaskCompletion.findOne({
    where: { id: completionId },
    include: [{ model: Task, as: 'task', where: { groupId: currentUser.groupId } }],
  })

  if (!completion) {
    throw new AppError(404, 'This log is gone already.')
  }

  const isOwnLog = completion.userId === currentUser.id
  if (!isOwnLog && !isAdminRole(currentUser.role)) {
    throw new AppError(403, 'You can only delete your own logged completions.')
  }

  // createdAt, not completedAt: a log for a day long ago can be removed too,
  // for 30 days after it was typed in.
  const age = Date.now() - new Date(completion.createdAt).getTime()
  if (age > REMOVE_DAYS * DAY_MS) {
    throw new AppError(400, `A log can only be removed for ${REMOVE_DAYS} days after it was made.`)
  }

  await completion.destroy()
}

module.exports = { logCompletion, getSentLog, deleteCompletion }
