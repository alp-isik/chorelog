// When each chore, person or name on a list was in a log last. MySQL finds it, like the sums of
// countTimes.js, so years of logs never leave the database.

const { fn, col } = require('sequelize')
const { Task, TaskCompletion } = require('../models')

// Map(value of the column -> time). column: 'taskId', 'userId' or 'selectedOptionId'. where: the logs
// that count, as for countTimes.
async function lastTimePer(groupId, where, column) {
  const rows = await TaskCompletion.findAll({
    attributes: [column, [fn('MAX', col('TaskCompletion.completedAt')), 'lastLoggedAt']],
    where,
    include: [{ model: Task, as: 'task', attributes: [], where: { groupId } }],
    group: [`TaskCompletion.${column}`],
    raw: true,
  })
  return new Map(rows.map((row) => [row[column], new Date(row.lastLoggedAt)]))
}

module.exports = { lastTimePer }
