// What the list of chores says about past logs: when each chore was last done and by whom, who did
// it today, the logs of today of the person who asks and the ones of the others, and when each
// option was picked last and how often lately. The last time in each room is in lastByRoom.js.

const { Op, fn, col } = require('sequelize')
const { DateTime } = require('luxon')
const { TaskCompletion, User } = require('../models')
const { shownName } = require('../utils/shownPerson')
const { countTimes } = require('./countTimes')
const { readLastByRoom } = require('./lastByRoom')
const { dayStart, readPeriod } = require('./period')
const { roomsOfLog, toRoomsResponse, toTaskResponse } = require('./points')

// The log sheet shows the options used most in this time first.
const LATELY_DAYS = 90

// When each task and each option was logged last: { taskTimes: Map(task id -> time),
// optionTimes: Map(option id -> time) }. One that was never logged is not in it. Not with lastTimePer.js:
// one query gives both here, for the page that people open most.
async function readLastTimes(taskIds) {
  const rows = await TaskCompletion.findAll({
    attributes: ['taskId', 'selectedOptionId', [fn('MAX', col('completedAt')), 'lastLoggedAt']],
    where: { taskId: taskIds },
    group: ['taskId', 'selectedOptionId'],
    raw: true,
  })
  const taskTimes = new Map()
  const optionTimes = new Map()
  for (const { taskId, selectedOptionId, lastLoggedAt } of rows) {
    const time = new Date(lastLoggedAt)
    if (!taskTimes.has(taskId) || time > taskTimes.get(taskId)) {
      taskTimes.set(taskId, time)
    }
    if (selectedOptionId) {
      optionTimes.set(selectedOptionId, time)
    }
  }
  return { taskTimes, optionTimes }
}

// One query for the logs of each task on its last day, up to its last log, and every log of today.
// taskTimes: from readLastTimes. Returns:
// - lastLoggers: Map(task id -> { id, username }), who logged it last.
// - lastDayPeople: Map(task id -> Map(user id -> { userId, username })), everybody who did it on its
//   last day.
// - loggersToday: Map(task id -> Map(user id -> { id, username, times })).
// - myLogs: Map(task id -> logs), the logs of today by the person with userId, newest first.
// - othersLogs: the same by everyone else.
async function readLastAndToday(taskTimes, startOfToday, userId, timeZone) {
  const lastLoggers = new Map()
  const lastDayPeople = new Map()
  const loggersToday = new Map()
  const myLogs = new Map()
  const othersLogs = new Map()
  if (taskTimes.size === 0) {
    return { lastLoggers, lastDayPeople, loggersToday, myLogs, othersLogs }
  }
  const lastDays = Array.from(taskTimes, ([taskId, completedAt]) => ({
    taskId,
    completedAt: { [Op.between]: [dayStart(completedAt, timeZone), completedAt] },
  }))
  const logsOfToday = {
    taskId: [...taskTimes.keys()],
    completedAt: { [Op.gte]: startOfToday },
  }
  const logs = await TaskCompletion.findAll({
    attributes: ['id', 'taskId', 'selectedOptionId', 'quantity', 'completedAt', 'isWholeHome'],
    where: { [Op.or]: [...lastDays, logsOfToday] },
    include: [{ model: User, as: 'user', attributes: ['id', 'username', 'isActive'] }, roomsOfLog],
    // The last log of a task comes last. Two logs for the same second: the
    // one typed in last counts.
    order: [
      ['completedAt', 'ASC'],
      ['id', 'ASC'],
    ],
  })
  for (const log of logs) {
    const { taskId, quantity, completedAt, user } = log
    const person = { id: user.id, username: shownName(user) }
    lastLoggers.set(taskId, person)
    // All of its logs here are of its last day: one of today makes today that day.
    const dayPeople = lastDayPeople.get(taskId) ?? new Map()
    dayPeople.set(user.id, { userId: user.id, username: person.username })
    lastDayPeople.set(taskId, dayPeople)
    if (completedAt < startOfToday) {
      continue
    }

    const people = loggersToday.get(taskId) ?? new Map()
    const timesBefore = people.get(user.id)?.times ?? 0
    people.set(user.id, { ...person, times: timesBefore + quantity })
    loggersToday.set(taskId, people)
    const logsOfTask = user.id === userId ? myLogs : othersLogs
    logsOfTask.set(taskId, [log, ...(logsOfTask.get(taskId) ?? [])])
  }
  return { lastLoggers, lastDayPeople, loggersToday, myLogs, othersLogs }
}

// How often each option was picked in the last 90 days: Map(option id -> times).
// startOfToday: in the household's time zone.
async function countLately(groupId, taskIds, startOfToday, timeZone) {
  const since = DateTime.fromJSDate(startOfToday, { zone: timeZone })
    .minus({ days: LATELY_DAYS - 1 })
    .startOf('day')
    .toJSDate()
  const where = {
    taskId: taskIds,
    selectedOptionId: { [Op.ne]: null },
    completedAt: { [Op.gte]: since },
  }
  const rows = await countTimes(groupId, where, ['selectedOptionId'])
  return new Map(rows.map((row) => [row.selectedOptionId, row.times]))
}

// people: Map(user id -> { id, username, times }), or undefined. A tie by name.
function mostFirst(people = new Map()) {
  return [...people.values()].sort(
    (a, b) => b.times - a.times || a.username.localeCompare(b.username),
  )
}

// A log of today for the log sheet, with the name that was picked and its rooms. task: with its options.
function logOfTodayResponse(log, task) {
  const { id, selectedOptionId, quantity, completedAt, isWholeHome } = log
  const option = task.options.find((other) => other.id === selectedOptionId)
  return {
    id,
    quantity,
    completedAt,
    option: option ? { label: option.label } : null,
    rooms: toRoomsResponse(log.places),
    isWholeHome,
  }
}

// The tasks as the API sends them in the list of chores. userId: the person who asks.
// tasks: read with their options and the time zone of their group, which the
// answer leaves out.
async function withLastLogs(tasks, userId) {
  if (tasks.length === 0) {
    return []
  }
  const { groupId } = tasks[0]
  const { timeZone } = tasks[0].group
  const [{ taskTimes, optionTimes }, lastByRoom] = await Promise.all([
    readLastTimes(tasks.map((task) => task.id)),
    readLastByRoom(groupId, timeZone),
  ])

  const today = readPeriod('day', null, null, timeZone)
  const [{ lastLoggers, lastDayPeople, loggersToday, myLogs, othersLogs }, timesLately] =
    await Promise.all([
      readLastAndToday(taskTimes, today.since, userId, timeZone),
      countLately(groupId, [...taskTimes.keys()], today.since, timeZone),
    ])

  return tasks.map((task) => {
    const { group: _group, ...fields } = toTaskResponse(task)
    return {
      ...fields,
      // The app sorts by it for "Not done in a while".
      lastLoggedAt: taskTimes.get(task.id) ?? null,
      lastLoggedBy: lastLoggers.get(task.id) ?? null,
      // Who else did it on that day.
      lastLoggedOthers: [...(lastDayPeople.get(task.id)?.values() ?? [])].filter(
        ({ userId: id }) => id !== lastLoggers.get(task.id).id,
      ),
      lastByRoom: lastByRoom.get(task.id) ?? [],
      peopleToday: mostFirst(loggersToday.get(task.id)),
      // The ones that their person can take back in the log sheet.
      myLogsToday: (myLogs.get(task.id) ?? []).map((log) => logOfTodayResponse(log, fields)),
      othersToday: (othersLogs.get(task.id) ?? []).map((log) => ({
        ...logOfTodayResponse(log, fields),
        userId: log.user.id,
        username: shownName(log.user),
      })),
      options: fields.options.map((option) => ({
        ...option,
        timesLately: timesLately.get(option.id) ?? 0,
        lastLoggedAt: optionTimes.get(option.id) ?? null,
      })),
    }
  })
}

module.exports = { withLastLogs }
