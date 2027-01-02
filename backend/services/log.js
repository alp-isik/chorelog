// Logging a chore, and the answer with the log: also for a second try, when the first answer got lost.
// What a log can hold is in logInput.js, and correcting or removing one in changeLog.js.

const { Op, ForeignKeyConstraintError, UniqueConstraintError } = require('sequelize')
const { DateTime } = require('luxon')
const { sequelize, LogRoom, Chore, ChoreOption, Log } = require('../models')
const AppError = require('../utils/AppError')
const { shownName } = require('../utils/shownPerson')
const { findHousehold } = require('./findHousehold')
const { readLogInput, readRoomIds } = require('./logInput')
const { NEWEST_FIRST, logIncludes, toResponse } = require('./logList')
const { readPeriod, doneAtWhere } = require('./period')
const { householdInclude } = require('./readChores')
const { findActiveRooms, isWholeHome } = require('./rooms')
const { sharingNameInHousehold } = require('./sharedNames')

// Far more than a day has. The list of chores sends every log of today, so endless ones would slow the
// app down for everyone.
const MAX_LOGS_A_DAY = 200
const JUST_DELETED = 'Someone just deleted this.'

// The log this person sent before with the same requestId, or null: its answer got lost, and
// the app tries again.
async function findSentLog(currentUser, choreId, requestId) {
  if (typeof requestId !== 'string') {
    return null
  }
  return Log.findOne({
    where: { userId: currentUser.id, choreId, requestId },
    include: logIncludes(currentUser.householdId),
  })
}

// The chore with its options and the time zone of its household, as readLogInput needs it.
async function findActiveChore(householdId, choreId) {
  const chore = await Chore.findOne({
    where: { id: choreId, householdId, isActive: true },
    include: [{ model: ChoreOption, as: 'options' }, householdInclude],
  })
  if (!chore) {
    throw new AppError(404, 'This chore is not on the list any more.')
  }
  return chore
}

// The where for the logs of the day with this moment, in the household's time zone.
function sameDayWhere(moment, timeZone) {
  const day = DateTime.fromJSDate(moment, { zone: timeZone }).toISODate()
  return doneAtWhere(readPeriod('range', day, day, timeZone))
}

// logId: of a log that moves to this day, or null for a new one. With no lock: a few logs at the same
// moment can pass the limit, and that slows nothing down.
async function refuseFullDay(currentUser, doneAt, timeZone, logId = null) {
  const others = await Log.count({
    where: {
      userId: currentUser.id,
      ...sameDayWhere(doneAt, timeZone),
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

// fields: the columns of the log. A log with no rooms is one row. One with rooms is all of its rows or none, and the log goes first:
// every change locks a person before a chore, and a chore before a room.
async function writeRows(fields, { roomIds, isWholeHome }) {
  if (roomIds.length === 0) {
    return Log.create(fields)
  }
  return sequelize.transaction(async (transaction) => {
    const log = await Log.create({ ...fields, isWholeHome }, { transaction })
    const places = roomIds.map((roomId) => ({ logId: log.id, roomId }))
    await LogRoom.bulkCreate(places, { transaction })
    return log
  })
}

// findPlace: reads the rooms that the log counts for, { roomIds, isWholeHome }. When an admin took one
// of them out just before the write, it runs once more: the log then counts for the rooms of now, or is
// refused with the reason.
async function writeLog(fields, findPlace) {
  const place = await findPlace()
  try {
    return await writeRows(fields, place)
  } catch (error) {
    if (!(error instanceof ForeignKeyConstraintError) || place.roomIds.length === 0) {
      throw error
    }
    return writeRows(fields, await findPlace())
  }
}

// Writes the log with its rooms, and reads it back with its chore, option and person. null when someone
// deleted the chore right after the write: its logs went with it.
async function saveLog(currentUser, chore, fields, findPlace) {
  try {
    const columns = { ...fields, choreId: chore.id, userId: currentUser.id }
    const { id } = await writeLog(columns, findPlace)
    return await Log.findByPk(id, { include: logIncludes(currentUser.householdId) })
  } catch (error) {
    // Another try with the same requestId was saved at the same moment.
    if (error instanceof UniqueConstraintError) {
      return findSentLog(currentUser, chore.id, fields.requestId)
    }
    // Someone deleted the chore or the option just before the write.
    if (error instanceof ForeignKeyConstraintError) {
      throw new AppError(404, JUST_DELETED)
    }
    throw error
  }
}

// Vacuum in the bedroom says nothing about the kitchen. True for a chore that is not done in rooms.
function hasRoomsOf(other, log) {
  const roomIds = other.places.map(({ roomId }) => roomId)
  return log.places.every(({ roomId }) => roomIds.includes(roomId))
}

// Another log of the same chore on the same day, in the household's time zone, or null: the app
// says "Mia did it too, at 18:20". The last one by someone else, else the person's own last one.
// people: everyone else who did it that day, [{ id, username }], the last one first. myLastAt: when
// the person did it before in all rooms of this log, or null.
async function findSameDayLog(householdId, log) {
  const household = await findHousehold(householdId)
  const others = await Log.findAll({
    where: {
      choreId: log.choreId,
      id: { [Op.ne]: log.id },
      ...sameDayWhere(log.doneAt, household.timeZone),
    },
    include: logIncludes(householdId),
    order: NEWEST_FIRST,
  })
  const byOthers = others.filter((other) => other.userId !== log.userId)
  const shown = byOthers[0] ?? others[0]
  if (!shown) {
    return null
  }
  // By id: two people can have the same name.
  const people = new Map(
    byOthers.map(({ user }) => [user.id, { id: user.id, username: shownName(user) }]),
  )
  const myLast = others.find((other) => other.userId === log.userId && hasRoomsOf(other, log))
  return {
    doneAt: shown.doneAt,
    people: [...people.values()],
    myLastAt: myLast?.doneAt ?? null,
  }
}

// { log, sameDay }: the log, and another one of that day.
async function answerFor(currentUser, log) {
  return {
    log: toResponse(log, await sharingNameInHousehold(currentUser.householdId)),
    sameDay: await findSameDayLog(currentUser.householdId, log),
  }
}

// Everyone in the household can log every chore on its list.
async function logChore(currentUser, choreId, input) {
  const sentLog = await findSentLog(currentUser, choreId, input.requestId)
  if (sentLog) {
    return answerFor(currentUser, sentLog)
  }

  const chore = await findActiveChore(currentUser.householdId, choreId)
  const fields = readLogInput(chore, input)
  await refuseFullDay(currentUser, fields.doneAt, chore.household.timeZone)
  const findPlace = async () => {
    const rooms = chore.roomScope === 'none' ? [] : await findActiveRooms(currentUser.householdId)
    const roomIds = readRoomIds(chore, input.roomIds, rooms)
    return { roomIds, isWholeHome: isWholeHome(roomIds, rooms) }
  }
  const log = await saveLog(currentUser, chore, fields, findPlace)
  if (!log) {
    throw new AppError(404, JUST_DELETED)
  }
  return answerFor(currentUser, log)
}

// Was my log saved? The answer that the app did not get, or nulls when it was not.
async function getSentLog(currentUser, choreId, requestId) {
  const sentLog = await findSentLog(currentUser, choreId, requestId)
  if (!sentLog) {
    return { log: null, sameDay: null }
  }
  return answerFor(currentUser, sentLog)
}

module.exports = {
  JUST_DELETED,
  findActiveChore,
  refuseFullDay,
  answerFor,
  logChore,
  getSentLog,
}
