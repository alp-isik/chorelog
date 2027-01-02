// Logging a chore, and the answer with the log: also for a second try, when the first answer got lost.
// What a log can hold is in logInput.js, and correcting or removing one in changeCompletion.js.

const { Op, ForeignKeyConstraintError, UniqueConstraintError } = require('sequelize')
const { DateTime } = require('luxon')
const { sequelize, CompletionRoom, Task, TaskOption, TaskCompletion } = require('../models')
const AppError = require('../utils/AppError')
const { shownName } = require('../utils/shownPerson')
const { NEWEST_FIRST, completionIncludes, toResponse } = require('./completionList')
const { findGroup } = require('./findGroup')
const { readLogInput, readRoomIds } = require('./logInput')
const { readPeriod, completedAtWhere } = require('./period')
const { groupInclude } = require('./readTasks')
const { findActiveRooms, isWholeHome } = require('./rooms')
const { sharingNameInGroup } = require('./sharedNames')

// Far more than a day has. The list of chores sends every log of today, so endless ones would slow the
// app down for everyone.
const MAX_LOGS_A_DAY = 200
const JUST_DELETED = 'Someone just deleted this.'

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

// findPlace: reads the rooms that the log counts for, { roomIds, isWholeHome }. When an admin took one
// of them out just before the write, it runs once more: the log then counts for the rooms of now, or is
// refused with the reason.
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

// Writes the log with its rooms, and reads it back with its chore, option and person. null when someone
// deleted the chore right after the write: its logs went with it.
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

// Vacuum in the bedroom says nothing about the kitchen. True for a chore that is not done in rooms.
function hasRoomsOf(other, completion) {
  const roomIds = other.places.map(({ roomId }) => roomId)
  return completion.places.every(({ roomId }) => roomIds.includes(roomId))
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

module.exports = {
  JUST_DELETED,
  findActiveTask,
  refuseFullDay,
  answerFor,
  logCompletion,
  getSentLog,
}
