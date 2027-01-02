// What was done in the rooms: the last log of each one, and the numbers of one room.

const { fn, col, literal, Op } = require('sequelize')
const { isInWholeHome } = require('../data/roomKinds')
const { Chore, Log, LogRoom, Room, User } = require('../models')
const AppError = require('../utils/AppError')
const { shownName } = require('../utils/shownPerson')
const { countTimes } = require('./countTimes')
const { findHousehold } = require('./findHousehold')
const { lastTimePer } = require('./lastTimePer')
const { checkPeriod, readPeriod, doneAtWhere } = require('./period')
const { floorInclude } = require('./rooms')
const { sharingName } = require('./sharedNames')
const { findChoresOf, lastDays, peopleWithTimes, sumTimes, timesPerChore } = require('./statsParts')

// When something was done last in each room: [{ roomId, lastLoggedAt }].
function readLastTimes(roomIds) {
  return LogRoom.findAll({
    attributes: ['roomId', [fn('MAX', col('log.doneAt')), 'lastLoggedAt']],
    where: { roomId: roomIds },
    include: [{ model: Log, as: 'log', attributes: [] }],
    group: ['LogRoom.roomId'],
    raw: true,
  })
}

// The logs of those moments, the one typed in last at the end.
async function readLastLogs(lastTimes) {
  if (lastTimes.length === 0) {
    return []
  }
  const moments = lastTimes.map(({ roomId, lastLoggedAt }) => ({
    roomId,
    '$log.doneAt$': lastLoggedAt,
  }))
  return LogRoom.findAll({
    where: { [Op.or]: moments },
    include: [
      {
        model: Log,
        as: 'log',
        attributes: ['doneAt'],
        include: [
          { model: Chore, as: 'chore', attributes: ['name'] },
          { model: User, as: 'user', attributes: ['id', 'username', 'isActive'] },
        ],
      },
    ],
    order: [['logId', 'ASC']],
  })
}

// True when a chore that is done in rooms was logged before the home had any.
async function hasLogsBeforeRooms(householdId) {
  const firstRoomAt = await Room.min('createdAt', { where: { householdId } })
  if (!firstRoomAt) {
    return false
  }
  const log = await Log.findOne({
    attributes: ['id'],
    where: { createdAt: { [Op.lt]: firstRoomAt } },
    include: [
      {
        model: Chore,
        as: 'chore',
        attributes: [],
        where: { householdId, roomScope: { [Op.ne]: 'none' } },
      },
    ],
  })
  return log !== null
}

// Every room, in order, with its last log or null, and the floors that they are on:
// { floors: [{ id, name }], rooms: [{ id, name, floorId, last }], hasOlderLogs }.
// last: { choreName, doneAt, userId, username }.
async function lastLogOfRooms(householdId) {
  // One query for the rooms and the floors, so they always fit each other.
  const rooms = await Room.findAll({
    where: { householdId, isActive: true },
    include: [floorInclude],
    order: [['position', 'ASC']],
  })
  const floors = new Map(rooms.filter((room) => room.floor).map(({ floor }) => [floor.id, floor]))
  const lastLogs = await readLastLogs(await readLastTimes(rooms.map((room) => room.id)))
  const lastOf = new Map(lastLogs.map(({ roomId, log }) => [roomId, log]))

  const roomsWithLast = rooms.map(({ id, name, floorId }) => {
    const log = lastOf.get(id)
    const last = log && {
      choreName: log.chore.name,
      doneAt: log.doneAt,
      userId: log.user.id,
      username: shownName(log.user),
    }
    return { id, name, floorId, last: last ?? null }
  })
  return {
    floors: [...floors.values()].map(({ id, name }) => ({ id, name })),
    rooms: roomsWithLast,
    hasOlderLogs: await hasLogsBeforeRooms(householdId),
  }
}

// The where for the logs of one room. room: a row, so its id is a number and safe in the SQL.
function inRoom(room) {
  const logIds = `(SELECT logId FROM log_rooms WHERE roomId = ${room.id})`
  return { id: { [Op.in]: literal(logIds) } }
}

// One room, also a removed one. The numbers have the names and the shape of statsForChore
// (choreStats.js), but in place of the options there are chores: the chores that were done in the
// period, most first. Their lastLoggedAt is of all time.
async function statsForRoom(householdId, roomId, period = 'week', from = null, to = null) {
  checkPeriod(period, from, to)

  const [household, room] = await Promise.all([
    findHousehold(householdId),
    Room.findOne({ where: { id: roomId, householdId }, include: [floorInclude] }),
  ])
  if (!room) {
    throw new AppError(404, 'This room is gone already.')
  }

  const range = readPeriod(period, from, to, household.timeZone)
  const where = inRoom(room)
  const [rows, days, lastTimes] = await Promise.all([
    countTimes(householdId, { ...where, ...doneAtWhere(range) }, ['choreId', 'userId']),
    lastDays(householdId, where, household.timeZone),
    lastTimePer(householdId, where, 'choreId'),
  ])
  const found = await findChoresOf(householdId, rows)
  // Only of these: one with the same name in another room can't be meant here.
  const chores = timesPerChore(found, rows, sharingName(found)).map((chore) => ({
    ...chore,
    lastLoggedAt: lastTimes.get(chore.id) ?? null,
  }))

  return {
    room: {
      id: room.id,
      name: room.name,
      kind: room.kind,
      picture: room.picture,
      inWholeHome: isInWholeHome(room),
      floorName: room.floor?.name ?? null,
      isActive: room.isActive,
    },
    period,
    ...range,
    timeZone: household.timeZone,
    times: sumTimes(rows),
    people: await peopleWithTimes(householdId, where, rows),
    chores,
    days,
  }
}

module.exports = { lastLogOfRooms, statsForRoom }
