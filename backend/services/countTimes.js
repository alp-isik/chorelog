// How often chores were done, added up by MySQL (GROUP BY), so years of logs never leave
// the database. A log with an amount of 3 counts as 3.

const { fn, col } = require('sequelize')
const { Task, TaskCompletion } = require('../models')

// The logs of a household that match, per key: [{ ...the keys, times }]. keys: names of
// columns, like 'userId', or [a part of SQL, its name], like the day of a log
// (householdDays.js).
async function countTimes(groupId, where, keys) {
  const rows = await TaskCompletion.findAll({
    attributes: [...keys, [fn('SUM', col('TaskCompletion.quantity')), 'times']],
    where,
    include: [{ model: Task, as: 'task', attributes: [], where: { groupId } }],
    group: keys.map((key) => (Array.isArray(key) ? key[1] : `TaskCompletion.${key}`)),
    raw: true,
  })
  return rows.map((row) => ({ ...row, times: Number(row.times) }))
}

module.exports = { countTimes }
