// The newest log of each chore in each room where it is done, with everybody who did it there on that
// day. For the list of chores (lastLogs.js).

const { Op, QueryTypes } = require('sequelize')
const { sequelize, Log, LogRoom, User } = require('../models')
const { shownName } = require('../utils/shownPerson')
const { dayStart } = require('./period')

// Who else did the chore in the room on the day of its newest log there: two people can do one chore
// on one day. newest: [{ choreId, roomId, doneAt, userId }]. Returns a function that gives the
// others of one of them, [{ userId, username }], the last one first.
async function readOthersThatDay(newest, timeZone) {
  // Most rooms had a chore on the same day, so each day of a chore is asked for once.
  const days = new Map()
  for (const { choreId, doneAt } of newest) {
    const start = dayStart(doneAt, timeZone)
    const key = `${choreId} ${start.getTime()}`
    const until = Math.max(doneAt, days.get(key)?.until ?? 0)
    days.set(key, { choreId, start, until })
  }
  if (days.size === 0) {
    return () => []
  }
  const logs = await Log.findAll({
    attributes: ['id', 'choreId', 'doneAt'],
    where: {
      [Op.or]: Array.from(days.values(), ({ choreId, start, until }) => ({
        choreId,
        doneAt: { [Op.between]: [start, new Date(until)] },
      })),
    },
    include: [
      { model: User, as: 'user', attributes: ['id', 'username', 'isActive'] },
      // separate: see roomsOfLog.
      {
        model: LogRoom,
        as: 'places',
        attributes: ['logId', 'roomId'],
        separate: true,
      },
    ],
    order: [
      ['doneAt', 'DESC'],
      ['id', 'DESC'],
    ],
  })

  const logsOfRoom = new Map()
  for (const log of logs) {
    for (const { roomId } of log.places) {
      const key = `${log.choreId} ${roomId}`
      logsOfRoom.set(key, [...(logsOfRoom.get(key) ?? []), log])
    }
  }
  return ({ choreId, roomId, doneAt, userId }) => {
    const start = dayStart(doneAt, timeZone)
    const others = new Map()
    for (const { user, doneAt: loggedAt } of logsOfRoom.get(`${choreId} ${roomId}`) ?? []) {
      if (user.id !== userId && loggedAt >= start && !others.has(user.id)) {
        others.set(user.id, { userId: user.id, username: shownName(user) })
      }
    }
    return [...others.values()]
  }
}

// The newest log of each chore in each room where it is done now: Map(chore id -> [{ roomId,
// doneAt, userId, username, others }]), in the order of the rooms. others: from
// readOthersThatDay. The rule for the rooms of a chore is the one of roomsOfChore (rooms.js), with
// isRoomFor (roomKinds.js).
//
// SQL by hand: LATERAL looks up one log for each pair, from the newest back. STRAIGHT_JOIN keeps the
// tables in this order: after many new logs, MySQL starts from the rooms and needs 30 times as long.
// Only the id inside, as the index logs_last_log has it.
async function readLastByRoom(householdId, timeZone) {
  const rows = await sequelize.query(
    `SELECT STRAIGHT_JOIN c.id AS choreId, r.id AS roomId, log.doneAt,
            u.id AS userId, u.username, u.isActive
     FROM chores c
     JOIN rooms r ON r.householdId = c.householdId AND r.isActive = 1 AND (
       c.roomScope = 'home'
       OR (c.roomScope = 'kind' AND (
         r.kind = c.roomKind OR (c.roomKind = 'bedroom' AND r.kind = 'kids-room')
       ))
       OR (c.roomScope = 'room' AND r.id = c.roomId)
     )
     JOIN LATERAL (
       SELECT STRAIGHT_JOIN l.id
       FROM logs l
       JOIN log_rooms p ON p.logId = l.id AND p.roomId = r.id
       WHERE l.choreId = c.id
       ORDER BY l.doneAt DESC, l.id DESC
       LIMIT 1
     ) newest
     JOIN logs log ON log.id = newest.id
     JOIN users u ON u.id = log.userId
     WHERE c.householdId = :householdId AND c.isActive = 1
     ORDER BY r.position, r.id`,
    { replacements: { householdId }, type: QueryTypes.SELECT },
  )
  const othersOf = await readOthersThatDay(rows, timeZone)
  const lastByRoom = new Map()
  for (const row of rows) {
    const { choreId, roomId, doneAt, userId, ...user } = row
    const last = { roomId, doneAt, userId, username: shownName(user), others: othersOf(row) }
    lastByRoom.set(choreId, [...(lastByRoom.get(choreId) ?? []), last])
  }
  return lastByRoom
}

module.exports = { readLastByRoom }
