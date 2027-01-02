// When each chore, person or name on a list was in a log last. MySQL finds it, like the sums of
// countTimes.js, so years of logs never leave the database.

const { fn, col } = require('sequelize')
const { Chore, Log } = require('../models')

// Map(value of the column -> time). column: 'choreId', 'userId' or 'selectedOptionId'. where: the logs
// that count, as for countTimes.
async function lastTimePer(householdId, where, column) {
  const rows = await Log.findAll({
    attributes: [column, [fn('MAX', col('Log.doneAt')), 'lastLoggedAt']],
    where,
    include: [{ model: Chore, as: 'chore', attributes: [], where: { householdId } }],
    group: [`Log.${column}`],
    raw: true,
  })
  return new Map(rows.map((row) => [row[column], new Date(row.lastLoggedAt)]))
}

module.exports = { lastTimePer }
