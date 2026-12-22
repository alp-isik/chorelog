// When each chore was last done and by whom, how often today, the last log of today of the
// person who asks, and how often each option was picked lately, for the list of chores.

const { Op, fn, col } = require('sequelize')
const { DateTime } = require('luxon')
const { TaskCompletion, User } = require('../models')
const { shownName } = require('../utils/shownPerson')
const { countTimes } = require('./countTimes')
const { readPeriod } = require('./period')
const { toTaskResponse } = require('./points')

// The log sheet shows the options used most in this time first.
const LATELY_DAYS = 90

// How often each option was picked in the last 90 days: Map(option id -> times).
// startOfToday: in the household's time zone.
async function countLately(groupId, taskIds, startOfToday, timeZone) {
  const since = DateTime.fromJSDate(startOfToday, { zone: timeZone })
    .minus({ days: LATELY_DAYS - 1 })
    .toJSDate()
  const where = {
    taskId: taskIds,
    selectedOptionId: { [Op.ne]: null },
    completedAt: { [Op.gte]: since },
  }
  const rows = await countTimes(groupId, where, ['selectedOptionId'])
  return new Map(rows.map((row) => [row.selectedOptionId, row.times]))
}

// Who logged each task last, how often it was done since the start of today, and the last
// log of today by the person with userId: { lastLoggers: Map(task id -> { id, username }),
// timesToday: Map(task id -> times), myLogs: Map(task id -> log) }. taskTimes: Map(task id -> the time of its last
// log). A log with an amount of 3 counts as 3. One query reads the last log
// of each task and every log of today.
async function readLastAndToday(taskTimes, startOfToday, userId) {
  const lastLoggers = new Map()
  const timesToday = new Map()
  const myLogs = new Map()
  if (taskTimes.size === 0) {
    return { lastLoggers, timesToday, myLogs }
  }
  const logs = await TaskCompletion.findAll({
    attributes: ['id', 'taskId', 'selectedOptionId', 'quantity', 'completedAt'],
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
  for (const log of logs) {
    const { taskId, quantity, completedAt, user } = log
    lastLoggers.set(taskId, { id: user.id, username: shownName(user) })
    if (completedAt >= startOfToday) {
      timesToday.set(taskId, (timesToday.get(taskId) ?? 0) + quantity)
      if (user.id === userId) {
        myLogs.set(taskId, log)
      }
    }
  }
  return { lastLoggers, timesToday, myLogs }
}

// The log that its person can take back in the log sheet, with the name that was picked, or
// null. task: with its options.
function myLogResponse(log, task) {
  if (!log) {
    return null
  }
  const { id, selectedOptionId, quantity, completedAt } = log
  const option = task.options.find((other) => other.id === selectedOptionId)
  return { id, quantity, completedAt, option: option ? { label: option.label } : null }
}

// The tasks as JSON, each with lastLoggedAt: the time of its last log in the
// household, or null. The app sorts by it for "Not done in a while". Each task also has
// lastLoggedBy, the person of that log, or null, and timesToday, how often
// the household did it today, in its own time zone, and myLogToday, the last log of today by
// the person with userId, or null. Each option has timesLately, how
// often it was picked in the last 90 days.
// tasks: read with their options and the time zone of their group, which the
// answer leaves out.
async function withLastLogs(tasks, userId) {
  if (tasks.length === 0) {
    return []
  }
  const lastLogs = await TaskCompletion.findAll({
    attributes: ['taskId', [fn('MAX', col('completedAt')), 'lastLoggedAt']],
    where: { taskId: tasks.map((task) => task.id) },
    group: ['taskId'],
    raw: true,
  })
  const taskTimes = new Map(lastLogs.map((log) => [log.taskId, new Date(log.lastLoggedAt)]))

  const { groupId } = tasks[0]
  const { timeZone } = tasks[0].group
  const today = readPeriod('day', null, null, timeZone)
  const [{ lastLoggers, timesToday, myLogs }, timesLately] = await Promise.all([
    readLastAndToday(taskTimes, today.since, userId),
    countLately(groupId, [...taskTimes.keys()], today.since, timeZone),
  ])

  return tasks.map((task) => {
    const json = toTaskResponse(task)
    delete json.group
    json.lastLoggedAt = taskTimes.get(task.id) ?? null
    json.lastLoggedBy = lastLoggers.get(task.id) ?? null
    json.timesToday = timesToday.get(task.id) ?? 0
    json.myLogToday = myLogResponse(myLogs.get(task.id), json)
    json.options = json.options.map((option) => ({
      ...option,
      timesLately: timesLately.get(option.id) ?? 0,
    }))
    return json
  })
}

module.exports = { withLastLogs }
