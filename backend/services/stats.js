// How often each chore was done in a period and by whom, the total of the
// period before, and the numbers of one chore: who did it last, who did it how
// often, and its options.

const { fn, col, Op } = require('sequelize')
const { DateTime } = require('luxon')
const { Task, TaskOption, TaskCompletion, Category, User } = require('../models')
const { shownPerson } = require('../utils/shownPerson')
const { countTimes } = require('./countTimes')
const { findGroup } = require('./findGroup')
const { householdDay } = require('./householdDays')
const { PAST_PERIODS, checkPeriod, readPeriod, completedAtWhere } = require('./period')
const { PLACE_FIELDS, placeOf, sharingNameInGroup } = require('./sharedNames')
const { findTaskInGroup } = require('./readTasks')

const STEPS = {
  day: { days: 1 },
  week: { weeks: 1 },
  month: { months: 1 },
  year: { years: 1 },
}
// The days in a row on a chore's page, today included.
const DAY_COUNT = 10

// The period before, as long as this one. For today: yesterday up to the same time. For this
// week: last week up to the same day and time. For last week or last month: all of the one before
// it. For a range: the same number of days just before it. Counted in days, not in hours: a day when the clocks change has 23 or 25.
function previousPeriod(period, current, now, timeZone) {
  const since = DateTime.fromJSDate(current.since, { zone: timeZone })
  if (period === 'range') {
    const until = DateTime.fromJSDate(current.until, { zone: timeZone })
    // Rounded: a range over a clock change at midnight is an hour short of whole days.
    const days = Math.round(until.diff(since, 'days').days)
    return { since: since.minus({ days }).startOf('day').toJSDate(), until: current.since }
  }

  if (Object.hasOwn(PAST_PERIODS, period)) {
    const before = since.minus({ [PAST_PERIODS[period]]: 1 })
    return { since: before.startOf('day').toJSDate(), until: current.since }
  }

  const step = STEPS[period]
  const sameMoment = DateTime.fromJSDate(now, { zone: timeZone }).minus(step)
  return { since: since.minus(step).startOf('day').toJSDate(), until: sameMoment.toJSDate() }
}

// The times of the rows that match, added up.
function sumTimes(rows, matches = () => true) {
  return rows.filter(matches).reduce((total, row) => total + row.times, 0)
}

// Who did the rows, and how often: [{ id, times }].
function timesPerPerson(rows) {
  const userIds = [...new Set(rows.map((row) => row.userId))].sort((a, b) => a - b)
  return userIds.map((id) => ({ id, times: sumTimes(rows, (row) => row.userId === id) }))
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

// period, from and to: see period.js. chores: the ones done in the period, with how often each
// person did them. previous is null for all time, and when the household has no log before the
// period.
async function statsForGroup(groupId, period = 'week', from = null, to = null) {
  checkPeriod(period, from, to)

  const group = await findGroup(groupId)
  const current = readPeriod(period, from, to, group.timeZone)
  const canCompare = current.since !== null && (await hasLogsBefore(groupId, current.since))
  const previous = canCompare ? previousPeriod(period, current, new Date(), group.timeZone) : null

  const [rows, previousRows] = await Promise.all([
    countTimes(groupId, completedAtWhere(current), ['taskId', 'userId']),
    previous ? countTimes(groupId, completedAtWhere(previous), ['taskId']) : [],
  ])
  const [tasks, sharing] = await Promise.all([
    Task.findAll({
      where: { id: rows.map((row) => row.taskId), groupId },
      attributes: ['id', 'name', ...PLACE_FIELDS],
      include: [{ model: Category, as: 'category', attributes: ['name'] }],
    }),
    sharingNameInGroup(groupId),
  ])

  const chores = tasks.map((task) => {
    const rowsOfChore = rows.filter((row) => row.taskId === task.id)
    return {
      id: task.id,
      name: task.name,
      ...placeOf(task, sharing),
      times: sumTimes(rowsOfChore),
      people: timesPerPerson(rowsOfChore),
    }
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

// The last 10 days of the logs that match, such as those of one chore, today last, with how often
// each person did it: [{ day: '2026-12-18', people: [{ id, times }] }].
async function lastDays(groupId, logs, timeZone) {
  const now = DateTime.now().setZone(timeZone)
  const firstDay = now.minus({ days: DAY_COUNT - 1 }).startOf('day')
  const where = { ...logs, completedAt: { [Op.gte]: firstDay.toJSDate() } }
  const rows = await countTimes(groupId, where, [
    'userId',
    await householdDay(groupId, timeZone, 'day'),
  ])

  const days = []
  for (let i = 0; i < DAY_COUNT; i += 1) {
    const day = firstDay.plus({ days: i }).toISODate()
    days.push({ day, people: timesPerPerson(rows.filter((row) => row.day === day)) })
  }
  return days
}

// When each person made the last log that matches: Map(userId -> time).
async function lastTimePerPerson(groupId, where) {
  const rows = await TaskCompletion.findAll({
    attributes: ['userId', [fn('MAX', col('TaskCompletion.completedAt')), 'lastLoggedAt']],
    where,
    include: [{ model: Task, as: 'task', attributes: [], where: { groupId } }],
    group: ['TaskCompletion.userId'],
    raw: true,
  })
  return new Map(rows.map((row) => [row.userId, new Date(row.lastLoggedAt)]))
}

// Everyone in the household, then those who logged it and are not in it any more. where: the logs of
// all time. rows: the ones of the period, from countTimes.
async function peopleWithTimes(groupId, where, rows) {
  const lastLoggedAt = await lastTimePerPerson(groupId, where)
  const users = await User.findAll({
    where: { [Op.or]: [{ groupId, isActive: true }, { id: [...lastLoggedAt.keys()] }] },
    attributes: ['id', 'username', 'color', 'isActive', 'groupId'],
    order: [['id', 'ASC']],
  })
  const people = users.map((user) => ({
    ...shownPerson(user, groupId),
    lastLoggedAt: lastLoggedAt.get(user.id) ?? null,
    times: sumTimes(rows, (row) => row.userId === user.id),
  }))
  return [
    ...people.filter((person) => person.isMember),
    ...people.filter((person) => !person.isMember),
  ]
}

// When each option of a chore was picked last: Map(option id -> time).
async function lastTimePerOption(taskId) {
  const rows = await TaskCompletion.findAll({
    attributes: ['selectedOptionId', [fn('MAX', col('completedAt')), 'lastLoggedAt']],
    where: { taskId, selectedOptionId: { [Op.ne]: null } },
    group: ['selectedOptionId'],
    raw: true,
  })
  return new Map(rows.map((row) => [row.selectedOptionId, new Date(row.lastLoggedAt)]))
}

// times: dates, or undefined for what was never logged. Null when all are.
function newest(times) {
  const logged = times.filter(Boolean)
  return logged.length > 0 ? new Date(Math.max(...logged)) : null
}

// How often each option was picked and by whom, most first:
// [{ id, label, times, people, lastLoggedAt }]. lastTimes: from lastTimePerOption, of all time.
// parentId: null for the options themselves, or a kind of dinner for the dishes under it. A kind
// counts its dishes too, was last picked when it or one of them was, and has them as names in the same shape:
// { label: 'Pasta', times: 5, names: [{ label: 'Carbonara', times: 2 }] }.
function optionTimes(options, rows, lastTimes, parentId = null) {
  const counts = []
  for (const { id, label } of options.filter((option) => option.parentId === parentId)) {
    const dishIds = options.filter((option) => option.parentId === id).map((dish) => dish.id)
    const ids = [id, ...dishIds]
    const optionRows = rows.filter((row) => ids.includes(row.selectedOptionId))
    if (optionRows.length === 0) {
      continue
    }

    const count = {
      id,
      label,
      times: sumTimes(optionRows),
      people: timesPerPerson(optionRows),
      lastLoggedAt: newest(ids.map((one) => lastTimes.get(one))),
    }
    const names = optionTimes(options, rows, lastTimes, id)
    if (names.length > 0) {
      count.names = names
    }
    counts.push(count)
  }
  return counts.sort(byTimesThenName((option) => option.label))
}

// One chore, also an archived one.
async function statsForTask(groupId, taskId, period = 'week', from = null, to = null) {
  checkPeriod(period, from, to)

  const [group, task] = await Promise.all([
    findGroup(groupId),
    findTaskInGroup(taskId, groupId, {
      include: [
        { model: TaskOption, as: 'options' },
        { model: Category, as: 'category', attributes: ['id', 'name', 'picture'] },
      ],
    }),
  ])

  const range = readPeriod(period, from, to, group.timeZone)
  const [rows, days, lastTimes] = await Promise.all([
    countTimes(groupId, { taskId: task.id, ...completedAtWhere(range) }, [
      'selectedOptionId',
      'userId',
    ]),
    lastDays(groupId, { taskId: task.id }, group.timeZone),
    lastTimePerOption(task.id),
  ])

  return {
    chore: { id: task.id, name: task.name, isActive: task.isActive, category: task.category },
    period,
    ...range,
    timeZone: group.timeZone,
    times: sumTimes(rows),
    people: await peopleWithTimes(groupId, { taskId: task.id }, rows),
    options: optionTimes(task.options, rows, lastTimes),
    days,
  }
}

module.exports = {
  byTimesThenName,
  lastDays,
  peopleWithTimes,
  statsForGroup,
  statsForTask,
  sumTimes,
  timesPerPerson,
}
