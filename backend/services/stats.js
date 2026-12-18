// How often each chore, and each option of a chore, was done in a period,
// by whom, and in the period before. A log with an amount of 3 counts as 3.
// MySQL adds up the amounts (GROUP BY), so a year of logs never leaves the
// database.

const { fn, col } = require('sequelize')
const { DateTime } = require('luxon')
const { Task, TaskOption, TaskCompletion, User, Group } = require('../models')
const { DELETED_MEMBER } = require('../utils/deletedMember')
const { checkPeriod, readPeriod, completedAtWhere } = require('./period')

const STATS_PERIODS = ['week', 'month', 'year', 'all', 'range']
const STEPS = { week: { weeks: 1 }, month: { months: 1 }, year: { years: 1 } }

// The period before, as long as this one: for this week so far, last week
// up to the same day and time; for a range, the same number of days just
// before it. All time has none.
function previousPeriod(period, current, now, timeZone) {
  if (period === 'all') {
    return null
  }
  if (period === 'range') {
    const length = current.until - current.since
    return { since: new Date(current.since - length), until: current.since }
  }
  const step = STEPS[period]
  return {
    since: DateTime.fromJSDate(current.since, { zone: timeZone }).minus(step).toJSDate(),
    until: DateTime.fromJSDate(now, { zone: timeZone }).minus(step).toJSDate(),
  }
}

// How often each chore and option of the household was done in a period, and
// per person when byUser: [{ taskId, selectedOptionId, userId, times }].
async function countTimes(groupId, range, byUser) {
  const keys = ['taskId', 'selectedOptionId']
  if (byUser) {
    keys.push('userId')
  }
  const rows = await TaskCompletion.findAll({
    attributes: [...keys, [fn('SUM', col('TaskCompletion.quantity')), 'times']],
    where: completedAtWhere(range),
    include: [{ model: Task, as: 'task', attributes: [], where: { groupId } }],
    group: keys.map((key) => `TaskCompletion.${key}`),
    raw: true,
  })
  return rows.map((row) => ({ ...row, times: Number(row.times) }))
}

function byTimesThenName(nameOf) {
  return (a, b) => b.times - a.times || nameOf(a).localeCompare(nameOf(b))
}

// The answer for one chore: its counts, its people and its options.
function newChore(task, hasPrevious) {
  return {
    id: task.id,
    name: task.name,
    times: 0,
    previousTimes: hasPrevious ? 0 : null,
    people: new Map(),
    options: new Map(),
  }
}

function countOption(chore, task, optionId, field, times, hasPrevious) {
  if (!task.hasOptions) {
    return
  }
  const option = task.options.find((item) => item.id === optionId)
  const entry = chore.options.get(optionId) ?? {
    id: optionId,
    label: option.label,
    times: 0,
    previousTimes: hasPrevious ? 0 : null,
  }
  entry[field] += times
  chore.options.set(optionId, entry)
}

// period: week, month, year, all or range (with from and to, both days
// included). The days start in the household's time zone.
async function statsForGroup(groupId, period = 'week', from = null, to = null) {
  checkPeriod(period, from, to, STATS_PERIODS)

  const group = await Group.findByPk(groupId)
  const now = new Date()
  const current = readPeriod(period, from, to, group.timeZone)
  const previous = previousPeriod(period, current, now, group.timeZone)
  const hasPrevious = previous !== null

  const [currentRows, previousRows] = await Promise.all([
    countTimes(groupId, current, true),
    hasPrevious ? countTimes(groupId, previous, false) : [],
  ])
  const allRows = [...currentRows, ...previousRows]
  const taskIds = [...new Set(allRows.map((row) => row.taskId))]
  const userIds = [...new Set(currentRows.map((row) => row.userId))]
  const [tasks, users] = await Promise.all([
    Task.findAll({
      where: { id: taskIds, groupId },
      include: [{ model: TaskOption, as: 'options' }],
    }),
    User.findAll({ where: { id: userIds }, attributes: ['id', 'username', 'isActive'] }),
  ])

  const chores = new Map()
  function choreFor(taskId) {
    const task = tasks.find((item) => item.id === taskId)
    if (!chores.has(taskId)) {
      chores.set(taskId, newChore(task, hasPrevious))
    }
    return { chore: chores.get(taskId), task }
  }

  for (const row of currentRows) {
    const { chore, task } = choreFor(row.taskId)
    chore.times += row.times
    countOption(chore, task, row.selectedOptionId, 'times', row.times, hasPrevious)
    const user = users.find((item) => item.id === row.userId)
    const person = chore.people.get(user.id) ?? {
      id: user.id,
      // A deleted account keeps its logs, not its name.
      username: user.isActive ? user.username : DELETED_MEMBER,
      times: 0,
    }
    person.times += row.times
    chore.people.set(user.id, person)
  }
  for (const row of previousRows) {
    const { chore, task } = choreFor(row.taskId)
    chore.previousTimes += row.times
    countOption(chore, task, row.selectedOptionId, 'previousTimes', row.times, hasPrevious)
  }

  // Most done first. A chore logged only in the period before has 0 now,
  // so it comes last, by name.
  const list = [...chores.values()].map((chore) => ({
    ...chore,
    people: [...chore.people.values()].sort(byTimesThenName((person) => person.username)),
    options: [...chore.options.values()].sort(byTimesThenName((option) => option.label)),
  }))
  list.sort(byTimesThenName((chore) => chore.name))

  return {
    period,
    ...current,
    timeZone: group.timeZone,
    previous,
    chores: list,
  }
}

module.exports = { statsForGroup }
