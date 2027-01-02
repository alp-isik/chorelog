// How often chores were done, added up by MySQL, so years of logs never leave the database. A
// log with an amount of 3 counts as 3.
//
// countTimes(7, { doneAt: { [Op.gte]: monday } }, ['choreId', 'userId']) sends, in short:
//   SELECT choreId, userId, SUM(quantity) AS times
//   FROM logs INNER JOIN chores ON chores.id = choreId AND chores.householdId = 7
//   WHERE doneAt >= '2026-12-27 23:00:00'
//   GROUP BY choreId, userId
// GROUP BY puts the logs with the same chore and person on one pile, and SUM adds up each pile:
//   [{ choreId: 3, userId: 1, times: 5 }, { choreId: 3, userId: 2, times: 1 }]

const { fn, col, literal } = require('sequelize')
const { Chore, Log } = require('../models')

// How many rooms a log counts for, as a key for countTimes: logs for the same number of rooms are
// worth the same.
const ROOM_COUNT = [
  literal('(SELECT COUNT(*) FROM log_rooms WHERE log_rooms.logId = `Log`.`id`)'),
  'roomCount',
]

// keys: what makes a pile. Names of columns, like 'userId', or [a part of SQL, its name], like
// the day of a log (householdDays.js).
async function countTimes(householdId, where, keys) {
  const groupBy = keys.map((key) => (Array.isArray(key) ? key[1] : `Log.${key}`))
  const rows = await Log.findAll({
    attributes: [...keys, [fn('SUM', col('Log.quantity')), 'times']],
    where,
    include: [{ model: Chore, as: 'chore', attributes: [], where: { householdId } }],
    group: groupBy,
    raw: true,
  })
  // MySQL sends a SUM as text.
  return rows.map((row) => ({ ...row, times: Number(row.times) }))
}

module.exports = { countTimes, ROOM_COUNT }
