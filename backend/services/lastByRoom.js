// The newest log of each chore in each room where it is done, with everybody who did it there on that
// day. For the list of chores (lastLogs.js).

const { Op, QueryTypes } = require('sequelize')
const { sequelize, CompletionRoom, TaskCompletion, User } = require('../models')
const { shownName } = require('../utils/shownPerson')
const { dayStart } = require('./period')

// Who else did the chore in the room on the day of its newest log there: two people can do one chore
// on one day. newest: [{ taskId, roomId, completedAt, userId }]. Returns a function that gives the
// others of one of them, [{ userId, username }], the last one first.
async function readOthersThatDay(newest, timeZone) {
  // Most rooms had a chore on the same day, so each day of a chore is asked for once.
  const days = new Map()
  for (const { taskId, completedAt } of newest) {
    const start = dayStart(completedAt, timeZone)
    const key = `${taskId} ${start.getTime()}`
    const until = Math.max(completedAt, days.get(key)?.until ?? 0)
    days.set(key, { taskId, start, until })
  }
  if (days.size === 0) {
    return () => []
  }
  const logs = await TaskCompletion.findAll({
    attributes: ['id', 'taskId', 'completedAt'],
    where: {
      [Op.or]: Array.from(days.values(), ({ taskId, start, until }) => ({
        taskId,
        completedAt: { [Op.between]: [start, new Date(until)] },
      })),
    },
    include: [
      { model: User, as: 'user', attributes: ['id', 'username', 'isActive'] },
      // separate: see roomsOfLog.
      {
        model: CompletionRoom,
        as: 'places',
        attributes: ['completionId', 'roomId'],
        separate: true,
      },
    ],
    order: [
      ['completedAt', 'DESC'],
      ['id', 'DESC'],
    ],
  })

  const logsOfRoom = new Map()
  for (const log of logs) {
    for (const { roomId } of log.places) {
      const key = `${log.taskId} ${roomId}`
      logsOfRoom.set(key, [...(logsOfRoom.get(key) ?? []), log])
    }
  }
  return ({ taskId, roomId, completedAt, userId }) => {
    const start = dayStart(completedAt, timeZone)
    const others = new Map()
    for (const { user, completedAt: loggedAt } of logsOfRoom.get(`${taskId} ${roomId}`) ?? []) {
      if (user.id !== userId && loggedAt >= start && !others.has(user.id)) {
        others.set(user.id, { userId: user.id, username: shownName(user) })
      }
    }
    return [...others.values()]
  }
}

// The newest log of each chore in each room where it is done now: Map(task id -> [{ roomId,
// completedAt, userId, username, others }]), in the order of the rooms. others: from
// readOthersThatDay. The rule for the rooms of a chore is the one of roomsOfChore (rooms.js), with
// isRoomFor (roomKinds.js).
//
// SQL by hand: LATERAL looks up one log for each pair, from the newest back. STRAIGHT_JOIN keeps the
// tables in this order: after many new logs, MySQL starts from the rooms and needs 30 times as long.
// Only the id inside, as the index task_completions_last_log has it.
async function readLastByRoom(groupId, timeZone) {
  const rows = await sequelize.query(
    `SELECT STRAIGHT_JOIN t.id AS taskId, r.id AS roomId, log.completedAt,
            u.id AS userId, u.username, u.isActive
     FROM tasks t
     JOIN rooms r ON r.groupId = t.groupId AND r.isActive = 1 AND (
       t.roomScope = 'home'
       OR (t.roomScope = 'kind' AND (
         r.kind = t.roomKind OR (t.roomKind = 'bedroom' AND r.kind = 'kids-room')
       ))
       OR (t.roomScope = 'room' AND r.id = t.roomId)
     )
     JOIN LATERAL (
       SELECT STRAIGHT_JOIN l.id
       FROM task_completions l
       JOIN completion_rooms p ON p.completionId = l.id AND p.roomId = r.id
       WHERE l.taskId = t.id
       ORDER BY l.completedAt DESC, l.id DESC
       LIMIT 1
     ) newest
     JOIN task_completions log ON log.id = newest.id
     JOIN users u ON u.id = log.userId
     WHERE t.groupId = :groupId AND t.isActive = 1
     ORDER BY r.position, r.id`,
    { replacements: { groupId }, type: QueryTypes.SELECT },
  )
  const othersOf = await readOthersThatDay(rows, timeZone)
  const lastByRoom = new Map()
  for (const row of rows) {
    const { taskId, roomId, completedAt, userId, ...user } = row
    const last = { roomId, completedAt, userId, username: shownName(user), others: othersOf(row) }
    lastByRoom.set(taskId, [...(lastByRoom.get(taskId) ?? []), last])
  }
  return lastByRoom
}

module.exports = { readLastByRoom }
