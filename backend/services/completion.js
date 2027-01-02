// Logging a chore, correcting a log or moving it to another day, and taking it back. What a log can hold is in logInput.js.

const { Op, ForeignKeyConstraintError, UniqueConstraintError } = require('sequelize')
const { DateTime } = require('luxon')
const { sequelize, CompletionRoom, Task, TaskOption, TaskCompletion } = require('../models')
const AppError = require('../utils/AppError')
const { isAdminRole } = require('../utils/roles')
const { shownName } = require('../utils/shownPerson')
const { parseId } = require('../utils/wholeNumber')
const { NEWEST_FIRST, completionIncludes, toResponse } = require('./completionList')
const { findGroup } = require('./findGroup')
const { readLogInput, readLogChanges, readNewDay, readRoomIds } = require('./logInput')
const { readPeriod, completedAtWhere } = require('./period')
const { findActiveRooms, isWholeHome } = require('./rooms')
const { sharingNameInGroup } = require('./sharedNames')
const { groupInclude } = require('./readTasks')

const DAY_MS = 24 * 60 * 60 * 1000
const REMOVE_DAYS = 30
const CHANGE_DAYS = 1
// Far more than a day has. The list of chores sends every log of today, so endless ones would slow the
// app down for everyone.
const MAX_LOGS_A_DAY = 200
const MAX_REMOVED_AT_ONCE = 200
const JUST_DELETED = 'Someone just deleted this.'
const GONE_ALREADY = 'This log is gone already.'

// The log this person sent before with the same requestId, or null: its answer got lost, and
// the app tries again.
async function findSentLog(currentUser, taskId, requestId) {
  if (typeof requestId !== 'string') {
    return null
  }
  return TaskCompletion.findOne({
    where: { userId: currentUser.id, taskId, requestId },
    include: completionIncludes(currentUser.groupId),
  })
}

// The chore with its options and the time zone of its household, as readLogInput needs it.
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

// A log with no rooms is one row. One with rooms is all of its rows or none, and the log goes first:
// every change locks a person before a chore, and a chore before a room.
async function writeRows(log, { roomIds, isWholeHome }) {
  if (roomIds.length === 0) {
    return TaskCompletion.create(log)
  }
  return sequelize.transaction(async (transaction) => {
    const completion = await TaskCompletion.create({ ...log, isWholeHome }, { transaction })
    const places = roomIds.map((roomId) => ({ completionId: completion.id, roomId }))
    await CompletionRoom.bulkCreate(places, { transaction })
    return completion
  })
}

// findPlace: reads the rooms that the log counts for, { roomIds, isWholeHome }. When an admin took one of them out just before
// the write, it runs once more: the log then counts for the rooms of now, or is refused with the reason.
async function writeLog(log, findPlace) {
  const place = await findPlace()
  try {
    return await writeRows(log, place)
  } catch (error) {
    if (!(error instanceof ForeignKeyConstraintError) || place.roomIds.length === 0) {
      throw error
    }
    return writeRows(log, await findPlace())
  }
}

// Writes the log with its rooms, and reads it back with its chore, option and person. null when someone deleted
// the chore right after the write: its logs went with it.
async function saveLog(currentUser, task, fields, findPlace) {
  try {
    const log = { ...fields, taskId: task.id, userId: currentUser.id }
    const { id } = await writeLog(log, findPlace)
    return await TaskCompletion.findByPk(id, { include: completionIncludes(currentUser.groupId) })
  } catch (error) {
    // Another try with the same requestId was saved at the same moment.
    if (error instanceof UniqueConstraintError) {
      return findSentLog(currentUser, task.id, fields.requestId)
    }
    // Someone deleted the chore or the option just before the write.
    if (error instanceof ForeignKeyConstraintError) {
      throw new AppError(404, JUST_DELETED)
    }
    throw error
  }
}

// The where for the logs of the day with this moment, in the household's time zone.
function sameDayWhere(moment, timeZone) {
  const day = DateTime.fromJSDate(moment, { zone: timeZone }).toISODate()
  return completedAtWhere(readPeriod('range', day, day, timeZone))
}

// logId: of a log that moves to this day, or null for a new one. With no lock: a few logs at the same
// moment can pass the limit, and that slows nothing down.
async function refuseFullDay(currentUser, completedAt, timeZone, logId = null) {
  const others = await TaskCompletion.count({
    where: {
      userId: currentUser.id,
      ...sameDayWhere(completedAt, timeZone),
      ...(logId && { id: { [Op.ne]: logId } }),
    },
  })
  if (others >= MAX_LOGS_A_DAY) {
    throw new AppError(
      400,
      `You have ${MAX_LOGS_A_DAY} logs on that day already, the most that one person can have.`,
    )
  }
}

// Another log of the same chore on the same day, in the household's time zone, or null: the app
// says "Mia did it too, at 18:20". The last one by someone else, else the person's own last one.
// people: everyone else who did it that day, [{ id, username }], the last one first. myLastAt: when
// the person did it before in all rooms of this log, or null.
async function findSameDayLog(groupId, completion) {
  const group = await findGroup(groupId)
  const others = await TaskCompletion.findAll({
    where: {
      taskId: completion.taskId,
      id: { [Op.ne]: completion.id },
      ...sameDayWhere(completion.completedAt, group.timeZone),
    },
    include: completionIncludes(groupId),
    order: NEWEST_FIRST,
  })
  const byOthers = others.filter((other) => other.userId !== completion.userId)
  const log = byOthers[0] ?? others[0]
  if (!log) {
    return null
  }
  // By id: two people can have the same name.
  const people = new Map(
    byOthers.map(({ user }) => [user.id, { id: user.id, username: shownName(user) }]),
  )
  const myLast = others.find(
    (other) => other.userId === completion.userId && hasRoomsOf(other, completion),
  )
  return {
    completedAt: log.completedAt,
    people: [...people.values()],
    myLastAt: myLast?.completedAt ?? null,
  }
}

// Vacuum in the bedroom says nothing about the kitchen. True for a chore that is not done in rooms.
function hasRoomsOf(other, completion) {
  const roomIds = other.places.map(({ roomId }) => roomId)
  return completion.places.every(({ roomId }) => roomIds.includes(roomId))
}

// { completion, sameDay }: the log, and another one of that day.
async function answerFor(currentUser, completion) {
  return {
    completion: toResponse(completion, await sharingNameInGroup(currentUser.groupId)),
    sameDay: await findSameDayLog(currentUser.groupId, completion),
  }
}

// Everyone in the household can log every chore on its list.
async function logCompletion(currentUser, taskId, input) {
  const sentLog = await findSentLog(currentUser, taskId, input.requestId)
  if (sentLog) {
    return answerFor(currentUser, sentLog)
  }

  const task = await findActiveTask(currentUser.groupId, taskId)
  const fields = readLogInput(task, input)
  await refuseFullDay(currentUser, fields.completedAt, task.group.timeZone)
  const findPlace = async () => {
    const rooms = task.roomScope === 'none' ? [] : await findActiveRooms(currentUser.groupId)
    const roomIds = readRoomIds(task, input.roomIds, rooms)
    return { roomIds, isWholeHome: isWholeHome(roomIds, rooms) }
  }
  const log = await saveLog(currentUser, task, fields, findPlace)
  if (!log) {
    throw new AppError(404, JUST_DELETED)
  }
  return answerFor(currentUser, log)
}

// Was my log saved? The answer that the app did not get, or nulls when it was not.
async function getSentLog(currentUser, taskId, requestId) {
  const sentLog = await findSentLog(currentUser, taskId, requestId)
  if (!sentLog) {
    return { completion: null, sameDay: null }
  }
  return answerFor(currentUser, sentLog)
}

async function findCompletion(currentUser, completionId) {
  const completion = await TaskCompletion.findOne({
    where: { id: completionId },
    include: completionIncludes(currentUser.groupId),
  })
  if (!completion) {
    throw new AppError(404, GONE_ALREADY)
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

module.exports = {
  logCompletion,
  getSentLog,
  changeCompletion,
  deleteCompletion,
  deleteCompletions,
}
