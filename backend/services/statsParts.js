// What the numbers of the household (stats.js), of one chore (choreStats.js) and of one room
// (roomStats.js) share: how often each chore was done, by whom, and the last days. rows: always from
// countTimes.js.

const { Op } = require('sequelize')
const { DateTime } = require('luxon')
const { Category, Chore, User } = require('../models')
const { shownPerson } = require('../utils/shownPerson')
const { countTimes } = require('./countTimes')
const { householdDay } = require('./householdDays')
const { lastTimePer } = require('./lastTimePer')
const { PLACE_FIELDS, placeOf } = require('./sharedNames')

// The days in a row on the page of a chore or a room, today included.
const DAY_COUNT = 10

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

// The chores that the rows are of, as timesPerChore needs them.
async function findChoresOf(householdId, rows) {
  return Chore.findAll({
    where: { id: rows.map((row) => row.choreId), householdId },
    attributes: ['id', 'name', ...PLACE_FIELDS],
    include: [{ model: Category, as: 'category', attributes: ['name'] }],
  })
}

// How often each chore was done and by whom, most first: [{ id, name, times, people }], each with its
// place (placeOf). chores: from findChoresOf. sharing: the ones that share a name (sharedNames.js).
function timesPerChore(chores, rows, sharing) {
  return chores
    .map((chore) => {
      const rowsOfChore = rows.filter((row) => row.choreId === chore.id)
      return {
        id: chore.id,
        name: chore.name,
        ...placeOf(chore, sharing),
        times: sumTimes(rowsOfChore),
        people: timesPerPerson(rowsOfChore),
      }
    })
    .sort(byTimesThenName((chore) => chore.name))
}

// Everyone in the household, then those who logged it and are not in it any more. where: the logs of
// all time. rows: the ones of the period.
async function peopleWithTimes(householdId, where, rows) {
  const lastLoggedAt = await lastTimePer(householdId, where, 'userId')
  const users = await User.findAll({
    where: { [Op.or]: [{ householdId, isActive: true }, { id: [...lastLoggedAt.keys()] }] },
    attributes: ['id', 'username', 'color', 'isActive', 'householdId'],
    order: [['id', 'ASC']],
  })
  const people = users.map((user) => ({
    ...shownPerson(user, householdId),
    lastLoggedAt: lastLoggedAt.get(user.id) ?? null,
    times: sumTimes(rows, (row) => row.userId === user.id),
  }))
  return [
    ...people.filter((person) => person.isMember),
    ...people.filter((person) => !person.isMember),
  ]
}

// The last 10 days of the logs that match, such as those of one chore, today last, with how often
// each person did it: [{ day: '2026-12-18', people: [{ id, times }] }].
async function lastDays(householdId, logs, timeZone) {
  const now = DateTime.now().setZone(timeZone)
  const firstDay = now.minus({ days: DAY_COUNT - 1 }).startOf('day')
  const where = { ...logs, doneAt: { [Op.gte]: firstDay.toJSDate() } }
  const rows = await countTimes(householdId, where, [
    'userId',
    await householdDay(householdId, timeZone, 'day'),
  ])

  const days = []
  for (let i = 0; i < DAY_COUNT; i += 1) {
    const day = firstDay.plus({ days: i }).toISODate()
    days.push({ day, people: timesPerPerson(rows.filter((row) => row.day === day)) })
  }
  return days
}

module.exports = {
  sumTimes,
  timesPerPerson,
  byTimesThenName,
  findChoresOf,
  timesPerChore,
  peopleWithTimes,
  lastDays,
}
