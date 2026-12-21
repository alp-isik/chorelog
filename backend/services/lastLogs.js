// When each chore was last done and by whom, how often today, and how often each
// option was picked lately, for the list of chores.

const { Op, fn, col } = require('sequelize')
const { DateTime } = require('luxon')
const { TaskCompletion, User } = require('../models')
const { shownName } = require('../utils/deletedMember')
const { readPeriod } = require('./period')
const { toTaskResponse } = require('./points')

// The log sheet shows the options used most in this time first.
const LATELY_DAYS = 90

// How often each option was picked in the last 90 days: Map(option id -> times). A log
// with an amount of 3 counts as 3. startOfToday: in the household's time zone.
async function countLately(taskIds, startOfToday, timeZone) {
  const since = DateTime.fromJSDate(startOfToday, { zone: timeZone })
    .minus({ days: LATELY_DAYS - 1 })
    .toJSDate()
  const rows = await TaskCompletion.findAll({
    attributes: ['selectedOptionId', [fn('SUM', col('quantity')), 'times']],
    where: {
      taskId: taskIds,
      selectedOptionId: { [Op.ne]: null },
      completedAt: { [Op.gte]: since },
    },
    group: ['selectedOptionId'],
    raw: true,
  })
  return new Map(rows.map((row) => [row.selectedOptionId, Number(row.times)]))
}

// Who logged each task last, and how often it was done since the start of
// today: { lastLoggers: Map(task id -> { id, username }), timesToday:
// Map(task id -> times) }. taskTimes: Map(task id -> the time of its last
// log). A log with an amount of 3 counts as 3. One query reads the last log
// of each task and every log of today.
async function readLastAndToday(taskTimes, startOfToday) {
  const lastLoggers = new Map()
  const timesToday = new Map()
  if (taskTimes.size === 0) {
    return { lastLoggers, timesToday }
  }
  const logs = await TaskCompletion.findAll({
    attributes: ['taskId', 'quantity', 'completedAt'],
    where: {
      [Op.or]: [
        ...[...taskTimes].map(([taskId, completedAt]) => ({ taskId, completedAt })),
        { taskId: [...taskTimes.keys()], completedAt: { [Op.gte]: startOfToday } },
      ],
    },
    include: [{ model: User, as: 'user', attributes: ['id', 'username', 'isActive'] }],
    // The last log of a task comes last. Two logs for the same second: the
    // one typed in last counts.
    order: [
      ['completedAt', 'ASC'],
      ['id', 'ASC'],
    ],
  })
  for (const { taskId, quantity, completedAt, user } of logs) {
    lastLoggers.set(taskId, { id: user.id, username: shownName(user) })
    if (completedAt >= startOfToday) {
      timesToday.set(taskId, (timesToday.get(taskId) ?? 0) + quantity)
    }
  }
  return { lastLoggers, timesToday }
}

// The tasks as JSON, each task and option with lastLoggedAt: the time of
// its last log in the household, or null. The app sorts by it for "Not
// done in a while" and for the recent options first. Each task also has
// lastLoggedBy, the person of that log, or null, and timesToday, how often
// the household did it today, in its own time zone. Each option has timesLately, how
// often it was picked in the last 90 days. The first query gives one
// row per task and option: the task's time is the latest of its rows.
// tasks: read with their options and the time zone of their group, which the
// answer leaves out.
async function withLastLogs(tasks) {
  if (tasks.length === 0) {
    return []
  }
  const lastLogs = await TaskCompletion.findAll({
    attributes: ['taskId', 'selectedOptionId', [fn('MAX', col('completedAt')), 'lastLoggedAt']],
    where: { taskId: tasks.map((task) => task.id) },
    group: ['taskId', 'selectedOptionId'],
    raw: true,
  })
  const taskTimes = new Map()
  const optionTimes = new Map()
  for (const log of lastLogs) {
    const time = new Date(log.lastLoggedAt)
    if (!taskTimes.has(log.taskId) || time > taskTimes.get(log.taskId)) {
      taskTimes.set(log.taskId, time)
    }
    if (log.selectedOptionId !== null) {
      optionTimes.set(log.selectedOptionId, time)
    }
  }

  const { timeZone } = tasks[0].group
  const today = readPeriod('day', null, null, timeZone)
  const [{ lastLoggers, timesToday }, timesLately] = await Promise.all([
    readLastAndToday(taskTimes, today.since),
    countLately([...taskTimes.keys()], today.since, timeZone),
  ])

  return tasks.map((task) => {
    const json = toTaskResponse(task)
    delete json.group
    json.lastLoggedAt = taskTimes.get(task.id) ?? null
    json.lastLoggedBy = lastLoggers.get(task.id) ?? null
    json.timesToday = timesToday.get(task.id) ?? 0
    json.options = json.options.map((option) => ({
      ...option,
      lastLoggedAt: optionTimes.get(option.id) ?? null,
      timesLately: timesLately.get(option.id) ?? 0,
    }))
    return json
  })
}

module.exports = { withLastLogs }
