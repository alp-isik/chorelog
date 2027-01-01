// How often chores were done, added up by MySQL, so years of logs never leave the database. A
// log with an amount of 3 counts as 3.
//
// countTimes(7, { completedAt: { [Op.gte]: monday } }, ['taskId', 'userId']) sends, in short:
//   SELECT taskId, userId, SUM(quantity) AS times
//   FROM task_completions INNER JOIN tasks ON tasks.id = taskId AND tasks.groupId = 7
//   WHERE completedAt >= '2026-12-27 23:00:00'
//   GROUP BY taskId, userId
// GROUP BY puts the logs with the same chore and person on one pile, and SUM adds up each pile:
//   [{ taskId: 3, userId: 1, times: 5 }, { taskId: 3, userId: 2, times: 1 }]

const { fn, col, literal } = require('sequelize')
const { Task, TaskCompletion } = require('../models')

// How many rooms a log counts for, as a key for countTimes: logs for the same number of rooms are
// worth the same.
const ROOM_COUNT = [
  literal(
    '(SELECT COUNT(*) FROM completion_rooms WHERE completion_rooms.completionId = `TaskCompletion`.`id`)',
  ),
  'roomCount',
]

// keys: what makes a pile. Names of columns, like 'userId', or [a part of SQL, its name], like
// the day of a log (householdDays.js).
async function countTimes(groupId, where, keys) {
  const groupBy = keys.map((key) => (Array.isArray(key) ? key[1] : `TaskCompletion.${key}`))
  const rows = await TaskCompletion.findAll({
    attributes: [...keys, [fn('SUM', col('TaskCompletion.quantity')), 'times']],
    where,
    include: [{ model: Task, as: 'task', attributes: [], where: { groupId } }],
    group: groupBy,
    raw: true,
  })
  // MySQL sends a SUM as text.
  return rows.map((row) => ({ ...row, times: Number(row.times) }))
}

module.exports = { countTimes, ROOM_COUNT }
