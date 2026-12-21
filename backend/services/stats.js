// How often each chore was done in a period and by whom, the total of the
// period before, and the numbers of one chore: who did it last, who did it how
// often, and its options. A log with an amount of 3 counts as 3. MySQL adds up
// the amounts (GROUP BY), so a year of logs never leaves the database.

const { fn, col, Op } = require('sequelize')
const { DateTime } = require('luxon')
const { Task, TaskOption, TaskCompletion, Category, User, Group } = require('../models')
const AppError = require('../utils/AppError')
const { shownName } = require('../utils/deletedMember')
const { checkPeriod, readPeriod, completedAtWhere } = require('./period')

const STATS_PERIODS = ['day', 'week', 'month', 'year', 'all', 'range']
const STEPS = {
  day: { days: 1 },
  week: { weeks: 1 },
  month: { months: 1 },
  year: { years: 1 },
}
// The days in a row on a chore's page, today included.
const DAY_COUNT = 10

// The period before, as long as this one: for today so far, yesterday up to
// the same time; for this week so far, last week up to the same day and time;
// for a range, the same number of days just before it. Not for all time, which has
// none. Counted in days of the household, not in hours: a day when the clocks
// change has 23 or 25.
function previousPeriod(period, current, now, timeZone) {
  const since = DateTime.fromJSDate(current.since, { zone: timeZone })
  const until = DateTime.fromJSDate(current.until ?? now, { zone: timeZone })
  const step = period === 'range' ? until.diff(since, 'days') : STEPS[period]
  return { since: since.minus(step).toJSDate(), until: until.minus(step).toJSDate() }
}

// How often the household's chores were done, per key. With the keys taskId and
// userId: [{ taskId, userId, times }].
async function countTimes(groupId, where, keys) {
  const rows = await TaskCompletion.findAll({
    attributes: [...keys, [fn('SUM', col('TaskCompletion.quantity')), 'times']],
    where,
    include: [{ model: Task, as: 'task', attributes: [], where: { groupId } }],
    group: keys.map((key) => `TaskCompletion.${key}`),
    raw: true,
  })
  return rows.map((row) => ({ ...row, times: Number(row.times) }))
}

// The times of the rows that match, added up.
function sumTimes(rows, matches = () => true) {
  return rows.filter(matches).reduce((total, row) => total + row.times, 0)
}

function byTimesThenName(nameOf) {
  return (a, b) => b.times - a.times || nameOf(a).localeCompare(nameOf(b))
}

// A household with no log before the period has nothing to compare with.
async function hasLogsBefore(groupId, since) {
  const log = await TaskCompletion.findOne({
    attributes: ['id'],
    where: { completedAt: { [Op.lt]: since } },
    include: [{ model: Task, as: 'task', attributes: [], where: { groupId } }],
  })
  return log !== null
}

// period: day (today), week, month, year, all or range (with from and to, both
// days included). The days start in the household's time zone. chores: the ones
// done in the period, with how often each person did them. previous is null for
// all time, and when the household has no log before the period.
async function statsForGroup(groupId, period = 'week', from = null, to = null) {
  checkPeriod(period, from, to, STATS_PERIODS)

  const group = await Group.findByPk(groupId)
  const current = readPeriod(period, from, to, group.timeZone)
  const canCompare = current.since !== null && (await hasLogsBefore(groupId, current.since))
  const previous = canCompare ? previousPeriod(period, current, new Date(), group.timeZone) : null

  const [rows, previousRows] = await Promise.all([
    countTimes(groupId, completedAtWhere(current), ['taskId', 'userId']),
    previous ? countTimes(groupId, completedAtWhere(previous), ['taskId']) : [],
  ])
  const tasks = await Task.findAll({
    where: { id: rows.map((row) => row.taskId), groupId },
    attributes: ['id', 'name'],
  })

  const chores = tasks.map(({ id, name }) => {
    const rowsOfChore = rows.filter((row) => row.taskId === id)
    const people = rowsOfChore.map((row) => ({ id: row.userId, times: row.times }))
    people.sort((a, b) => a.id - b.id)
    return { id, name, times: sumTimes(rowsOfChore), people }
  })
  chores.sort(byTimesThenName((chore) => chore.name))

  return {
    period,
    ...current,
    timeZone: group.timeZone,
    previous: previous && { ...previous, times: sumTimes(previousRows) },
    chores,
  }
}

// The last 10 days of a chore, today last, with how often each person did
// it: [{ day: '2026-12-18', people: [{ id, times }] }]. The days are split
// here, not in SQL: MySQL knows time zones by name only when its time zone
// tables are loaded.
async function lastDays(groupId, taskId, timeZone) {
  const today = DateTime.now().setZone(timeZone).startOf('day')
  const firstDay = today.minus({ days: DAY_COUNT - 1 })
  const rows = await countTimes(
    groupId,
    { taskId, completedAt: { [Op.gte]: firstDay.toJSDate() } },
    ['userId', 'completedAt'],
  )

  const days = []
  for (let i = 0; i < DAY_COUNT; i += 1) {
    const day = firstDay.plus({ days: i }).toISODate()
    const rowsOfDay = rows.filter(
      (row) => DateTime.fromJSDate(row.completedAt, { zone: timeZone }).toISODate() === day,
    )
    const userIds = [...new Set(rowsOfDay.map((row) => row.userId))].sort((a, b) => a - b)
    const people = userIds.map((id) => ({
      id,
      times: sumTimes(rowsOfDay, (row) => row.userId === id),
    }))
    days.push({ day, people })
  }
  return days
}

// The last log of a chore per person: Map(userId -> time).
async function lastLogs(groupId, taskId) {
  const rows = await TaskCompletion.findAll({
    attributes: ['userId', [fn('MAX', col('TaskCompletion.completedAt')), 'lastLoggedAt']],
    where: { taskId },
    include: [{ model: Task, as: 'task', attributes: [], where: { groupId } }],
    group: ['TaskCompletion.userId'],
    raw: true,
  })
  return new Map(rows.map((row) => [row.userId, new Date(row.lastLoggedAt)]))
}

// How often each option was picked, most first: [{ id, label, times }]. A kind counts
// its dishes too, and has them as names in the same shape.
function optionTimes(options, rows) {
  function countUnder(parentId) {
    return options
      .filter((option) => option.parentId === parentId)
      .map(({ id, label }) => {
        const names = countUnder(id)
        const own = sumTimes(rows, (row) => row.selectedOptionId === id)
        const times = own + sumTimes(names)
        return names.length > 0 ? { id, label, times, names } : { id, label, times }
      })
      .filter((option) => option.times > 0)
      .sort(byTimesThenName((option) => option.label))
  }
  return countUnder(null)
}

// One chore, also an archived one: how often it was done in a period, by
// whom and with which option, the last 10 days, and when each person last
// did it. The people are everyone in the household, then those who logged
// it and are not in the household any more.
async function statsForTask(groupId, taskId, period = 'week', from = null, to = null) {
  checkPeriod(period, from, to, STATS_PERIODS)

  const [group, task] = await Promise.all([
    Group.findByPk(groupId),
    Task.findOne({
      where: { id: taskId, groupId },
      include: [
        { model: TaskOption, as: 'options' },
        { model: Category, as: 'category', attributes: ['id', 'name', 'picture'] },
      ],
    }),
  ])
  if (!task) {
    throw new AppError(404, 'This chore is gone already.')
  }

  const range = readPeriod(period, from, to, group.timeZone)
  const [rows, days, lastLoggedAt] = await Promise.all([
    countTimes(groupId, { taskId: task.id, ...completedAtWhere(range) }, [
      'selectedOptionId',
      'userId',
    ]),
    lastDays(groupId, task.id, group.timeZone),
    lastLogs(groupId, task.id),
  ])
  const users = await User.findAll({
    where: { [Op.or]: [{ groupId, isActive: true }, { id: [...lastLoggedAt.keys()] }] },
    attributes: ['id', 'username', 'color', 'isActive', 'groupId'],
    order: [['id', 'ASC']],
  })

  const people = users.map((user) => {
    const isMember = user.isActive && user.groupId === groupId
    return {
      id: user.id,
      username: shownName(user),
      isMember,
      // The color of someone who left is free again, or has a new owner.
      color: isMember ? user.color : null,
      lastLoggedAt: lastLoggedAt.get(user.id) ?? null,
      times: sumTimes(rows, (row) => row.userId === user.id),
    }
  })

  return {
    chore: { id: task.id, name: task.name, isActive: task.isActive, category: task.category },
    period,
    ...range,
    timeZone: group.timeZone,
    times: sumTimes(rows),
    people: [
      ...people.filter((person) => person.isMember),
      ...people.filter((person) => !person.isMember),
    ],
    options: optionTimes(task.options, rows),
    days,
  }
}

module.exports = { statsForGroup, statsForTask }
