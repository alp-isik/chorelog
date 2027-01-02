// What the list of chores says about past logs: when each chore was last done and by whom, who did
// it today, the logs of today of the person who asks and the ones of the others, and when each
// option was picked last and how often lately. The last time in each room is in lastByRoom.js.

const { Op, fn, col } = require('sequelize')
const { DateTime } = require('luxon')
const { Log, User } = require('../models')
const { shownName } = require('../utils/shownPerson')
const { countTimes } = require('./countTimes')
const { readLastByRoom } = require('./lastByRoom')
const { dayStart, readPeriod } = require('./period')
const { roomsOfLog, toChoreResponse, toRoomsResponse } = require('./points')

// The log sheet shows the options used most in this time first.
const LATELY_DAYS = 90

// When each chore and each option was logged last: { choreTimes: Map(chore id -> time),
// optionTimes: Map(option id -> time) }. One that was never logged is not in it. Not with lastTimePer.js:
// one query gives both here, for the page that people open most.
async function readLastTimes(choreIds) {
  const rows = await Log.findAll({
    attributes: ['choreId', 'selectedOptionId', [fn('MAX', col('doneAt')), 'lastLoggedAt']],
    where: { choreId: choreIds },
    group: ['choreId', 'selectedOptionId'],
    raw: true,
  })
  const choreTimes = new Map()
  const optionTimes = new Map()
  for (const { choreId, selectedOptionId, lastLoggedAt } of rows) {
    const time = new Date(lastLoggedAt)
    if (!choreTimes.has(choreId) || time > choreTimes.get(choreId)) {
      choreTimes.set(choreId, time)
    }
    if (selectedOptionId) {
      optionTimes.set(selectedOptionId, time)
    }
  }
  return { choreTimes, optionTimes }
}

// One query for the logs of each chore on its last day, up to its last log, and every log of today.
// choreTimes: from readLastTimes. Returns:
// - lastLoggers: Map(chore id -> { id, username }), who logged it last.
// - lastDayPeople: Map(chore id -> Map(user id -> { userId, username })), everybody who did it on its
//   last day.
// - loggersToday: Map(chore id -> Map(user id -> { id, username, times })).
// - myLogs: Map(chore id -> logs), the logs of today by the person with userId, newest first.
// - othersLogs: the same by everyone else.
async function readLastAndToday(choreTimes, startOfToday, userId, timeZone) {
  const lastLoggers = new Map()
  const lastDayPeople = new Map()
  const loggersToday = new Map()
  const myLogs = new Map()
  const othersLogs = new Map()
  if (choreTimes.size === 0) {
    return { lastLoggers, lastDayPeople, loggersToday, myLogs, othersLogs }
  }
  const lastDays = Array.from(choreTimes, ([choreId, doneAt]) => ({
    choreId,
    doneAt: { [Op.between]: [dayStart(doneAt, timeZone), doneAt] },
  }))
  const logsOfToday = {
    choreId: [...choreTimes.keys()],
    doneAt: { [Op.gte]: startOfToday },
  }
  const logs = await Log.findAll({
    attributes: ['id', 'choreId', 'selectedOptionId', 'quantity', 'doneAt', 'isWholeHome'],
    where: { [Op.or]: [...lastDays, logsOfToday] },
    include: [{ model: User, as: 'user', attributes: ['id', 'username', 'isActive'] }, roomsOfLog],
    // The last log of a chore comes last. Two logs for the same second: the
    // one typed in last counts.
    order: [
      ['doneAt', 'ASC'],
      ['id', 'ASC'],
    ],
  })
  for (const log of logs) {
    const { choreId, quantity, doneAt, user } = log
    const person = { id: user.id, username: shownName(user) }
    lastLoggers.set(choreId, person)
    // All of its logs here are of its last day: one of today makes today that day.
    const dayPeople = lastDayPeople.get(choreId) ?? new Map()
    dayPeople.set(user.id, { userId: user.id, username: person.username })
    lastDayPeople.set(choreId, dayPeople)
    if (doneAt < startOfToday) {
      continue
    }

    const people = loggersToday.get(choreId) ?? new Map()
    const timesBefore = people.get(user.id)?.times ?? 0
    people.set(user.id, { ...person, times: timesBefore + quantity })
    loggersToday.set(choreId, people)
    const logsOfChore = user.id === userId ? myLogs : othersLogs
    logsOfChore.set(choreId, [log, ...(logsOfChore.get(choreId) ?? [])])
  }
  return { lastLoggers, lastDayPeople, loggersToday, myLogs, othersLogs }
}

// How often each option was picked in the last 90 days: Map(option id -> times).
// startOfToday: in the household's time zone.
async function countLately(householdId, choreIds, startOfToday, timeZone) {
  const since = DateTime.fromJSDate(startOfToday, { zone: timeZone })
    .minus({ days: LATELY_DAYS - 1 })
    .startOf('day')
    .toJSDate()
  const where = {
    choreId: choreIds,
    selectedOptionId: { [Op.ne]: null },
    doneAt: { [Op.gte]: since },
  }
  const rows = await countTimes(householdId, where, ['selectedOptionId'])
  return new Map(rows.map((row) => [row.selectedOptionId, row.times]))
}

// people: Map(user id -> { id, username, times }), or undefined. A tie by name.
function mostFirst(people = new Map()) {
  return [...people.values()].sort(
    (a, b) => b.times - a.times || a.username.localeCompare(b.username),
  )
}

// A log of today for the log sheet, with the name that was picked and its rooms. chore: with its options.
function logOfTodayResponse(log, chore) {
  const { id, selectedOptionId, quantity, doneAt, isWholeHome } = log
  const option = chore.options.find((other) => other.id === selectedOptionId)
  return {
    id,
    quantity,
    doneAt,
    option: option ? { label: option.label } : null,
    rooms: toRoomsResponse(log.places),
    isWholeHome,
  }
}

// The chores as the API sends them in the list of chores. userId: the person who asks.
// chores: read with their options and the time zone of their household, which the
// answer leaves out.
async function withLastLogs(chores, userId) {
  if (chores.length === 0) {
    return []
  }
  const { householdId } = chores[0]
  const { timeZone } = chores[0].household
  const [{ choreTimes, optionTimes }, lastByRoom] = await Promise.all([
    readLastTimes(chores.map((chore) => chore.id)),
    readLastByRoom(householdId, timeZone),
  ])

  const today = readPeriod('day', null, null, timeZone)
  const [{ lastLoggers, lastDayPeople, loggersToday, myLogs, othersLogs }, timesLately] =
    await Promise.all([
      readLastAndToday(choreTimes, today.since, userId, timeZone),
      countLately(householdId, [...choreTimes.keys()], today.since, timeZone),
    ])

  return chores.map((chore) => {
    const { household: _household, ...fields } = toChoreResponse(chore)
    return {
      ...fields,
      // The app sorts by it for "Not done in a while".
      lastLoggedAt: choreTimes.get(chore.id) ?? null,
      lastLoggedBy: lastLoggers.get(chore.id) ?? null,
      // Who else did it on that day.
      lastLoggedOthers: [...(lastDayPeople.get(chore.id)?.values() ?? [])].filter(
        ({ userId: id }) => id !== lastLoggers.get(chore.id).id,
      ),
      lastByRoom: lastByRoom.get(chore.id) ?? [],
      peopleToday: mostFirst(loggersToday.get(chore.id)),
      // The ones that their person can take back in the log sheet.
      myLogsToday: (myLogs.get(chore.id) ?? []).map((log) => logOfTodayResponse(log, fields)),
      othersToday: (othersLogs.get(chore.id) ?? []).map((log) => ({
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
