// What was done in the rooms: the last log of each one, and the numbers of one room.

const { fn, col, literal, Op } = require('sequelize')
const { isInWholeHome } = require('../data/roomKinds')
const { Category, CompletionRoom, Room, Task, TaskCompletion, User } = require('../models')
const AppError = require('../utils/AppError')
const { shownName } = require('../utils/shownPerson')
const { countTimes } = require('./countTimes')
const { findGroup } = require('./findGroup')
const { checkPeriod, readPeriod, completedAtWhere } = require('./period')
const { floorInclude } = require('./rooms')
const { PLACE_FIELDS, placeOf, sharingName } = require('./sharedNames')
const { byTimesThenName, lastDays, peopleWithTimes, sumTimes, timesPerPerson } = require('./stats')

// When something was done last in each room: [{ roomId, lastLoggedAt }].
function readLastTimes(roomIds) {
  return CompletionRoom.findAll({
    attributes: ['roomId', [fn('MAX', col('completion.completedAt')), 'lastLoggedAt']],
    where: { roomId: roomIds },
    include: [{ model: TaskCompletion, as: 'completion', attributes: [] }],
    group: ['CompletionRoom.roomId'],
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
    '$completion.completedAt$': lastLoggedAt,
  }))
  return CompletionRoom.findAll({
    where: { [Op.or]: moments },
    include: [
      {
        model: TaskCompletion,
        as: 'completion',
        attributes: ['completedAt'],
        include: [
          { model: Task, as: 'task', attributes: ['name'] },
          { model: User, as: 'user', attributes: ['id', 'username', 'isActive'] },
        ],
      },
    ],
    order: [['completionId', 'ASC']],
  })
}

// True when a chore that is done in rooms was logged before the home had any.
async function hasLogsBeforeRooms(groupId) {
  const firstRoomAt = await Room.min('createdAt', { where: { groupId } })
  if (!firstRoomAt) {
    return false
  }
  const log = await TaskCompletion.findOne({
    attributes: ['id'],
    where: { createdAt: { [Op.lt]: firstRoomAt } },
    include: [
      {
        model: Task,
        as: 'task',
        attributes: [],
        where: { groupId, roomScope: { [Op.ne]: 'none' } },
      },
    ],
  })
  return log !== null
}

// Every room, in order, with its last log or null, and the floors that they are on:
// { floors: [{ id, name }], rooms: [{ id, name, floorId, last }], hasOlderLogs }.
// last: { taskName, completedAt, userId, username }.
async function lastLogOfRooms(groupId) {
  // One query for the rooms and the floors, so they always fit each other.
  const rooms = await Room.findAll({
    where: { groupId, isActive: true },
    include: [floorInclude],
    order: [['position', 'ASC']],
  })
  const floors = new Map(rooms.filter((room) => room.floor).map(({ floor }) => [floor.id, floor]))
  const lastLogs = await readLastLogs(await readLastTimes(rooms.map((room) => room.id)))
  const lastOf = new Map(lastLogs.map(({ roomId, completion }) => [roomId, completion]))

  const roomsWithLast = rooms.map(({ id, name, floorId }) => {
    const log = lastOf.get(id)
    const last = log && {
      taskName: log.task.name,
      completedAt: log.completedAt,
      userId: log.user.id,
      username: shownName(log.user),
    }
    return { id, name, floorId, last: last ?? null }
  })
  return {
    floors: [...floors.values()].map(({ id, name }) => ({ id, name })),
    rooms: roomsWithLast,
    hasOlderLogs: await hasLogsBeforeRooms(groupId),
  }
}

// The where for the logs of one room. room: a row, so its id is a number and safe in the SQL.
function inRoom(room) {
  const logIds = `(SELECT completionId FROM completion_rooms WHERE roomId = ${room.id})`
  return { id: { [Op.in]: literal(logIds) } }
}

// When each chore was done last in the room: Map(task id -> time).
async function lastTimePerTask(where) {
  const rows = await TaskCompletion.findAll({
    attributes: ['taskId', [fn('MAX', col('completedAt')), 'lastLoggedAt']],
    where,
    group: ['taskId'],
    raw: true,
  })
  return new Map(rows.map((row) => [row.taskId, new Date(row.lastLoggedAt)]))
}

// One room, also a removed one. The numbers have the names and the shape of statsForTask, but in
// place of the options there are tasks: the chores that were done in the period, most first. Their
// lastLoggedAt is of all time.
async function statsForRoom(groupId, roomId, period = 'week', from = null, to = null) {
  checkPeriod(period, from, to)

  const [group, room] = await Promise.all([
    findGroup(groupId),
    Room.findOne({ where: { id: roomId, groupId }, include: [floorInclude] }),
  ])
  if (!room) {
    throw new AppError(404, 'This room is gone already.')
  }

  const range = readPeriod(period, from, to, group.timeZone)
  const where = inRoom(room)
  const [rows, days, lastTimes] = await Promise.all([
    countTimes(groupId, { ...where, ...completedAtWhere(range) }, ['taskId', 'userId']),
    lastDays(groupId, where, group.timeZone),
    lastTimePerTask(where),
  ])
  const chores = await Task.findAll({
    where: { id: rows.map((row) => row.taskId), groupId },
    attributes: ['id', 'name', ...PLACE_FIELDS],
    include: [{ model: Category, as: 'category', attributes: ['name'] }],
  })
  // Only of these: one with the same name in another room can't be meant here.
  const sharing = sharingName(chores)
  const tasks = chores.map((task) => {
    const rowsOfChore = rows.filter((row) => row.taskId === task.id)
    return {
      id: task.id,
      name: task.name,
      ...placeOf(task, sharing),
      times: sumTimes(rowsOfChore),
      people: timesPerPerson(rowsOfChore),
      lastLoggedAt: lastTimes.get(task.id) ?? null,
    }
  })
  tasks.sort(byTimesThenName((chore) => chore.name))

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
    timeZone: group.timeZone,
    times: sumTimes(rows),
    people: await peopleWithTimes(groupId, where, rows),
    tasks,
    days,
  }
}

module.exports = { lastLogOfRooms, statsForRoom }
