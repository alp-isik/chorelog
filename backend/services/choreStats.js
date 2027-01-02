// The numbers of one chore in a period: how often it was done and by whom, what was picked from its
// list, and its last days.

const { Category, ChoreOption } = require('../models')
const { countTimes } = require('./countTimes')
const { findHousehold } = require('./findHousehold')
const { lastTimePer } = require('./lastTimePer')
const { checkPeriod, readPeriod, doneAtWhere } = require('./period')
const { findChoreInHousehold } = require('./readChores')
const {
  byTimesThenName,
  lastDays,
  peopleWithTimes,
  sumTimes,
  timesPerPerson,
} = require('./statsParts')

// times: dates, or undefined for what was never logged. Null when all are.
function newest(times) {
  const logged = times.filter(Boolean)
  return logged.length > 0 ? new Date(Math.max(...logged)) : null
}

// How often each option was picked and by whom, most first:
// [{ id, label, times, people, lastLoggedAt }]. lastTimes: when each was picked last, of all time.
// parentId: null for the options themselves, or a kind of dinner for the dishes under it. A kind
// counts its dishes too, was last picked when it or one of them was, and has them as names in the
// same shape:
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
async function statsForChore(householdId, choreId, period = 'week', from = null, to = null) {
  checkPeriod(period, from, to)

  const [household, chore] = await Promise.all([
    findHousehold(householdId),
    findChoreInHousehold(choreId, householdId, {
      include: [
        { model: ChoreOption, as: 'options' },
        { model: Category, as: 'category', attributes: ['id', 'name', 'picture'] },
      ],
    }),
  ])

  const range = readPeriod(period, from, to, household.timeZone)
  const [rows, days, lastTimes] = await Promise.all([
    countTimes(householdId, { choreId: chore.id, ...doneAtWhere(range) }, [
      'selectedOptionId',
      'userId',
    ]),
    lastDays(householdId, { choreId: chore.id }, household.timeZone),
    lastTimePer(householdId, { choreId: chore.id }, 'selectedOptionId'),
  ])

  return {
    chore: { id: chore.id, name: chore.name, isActive: chore.isActive, category: chore.category },
    period,
    ...range,
    timeZone: household.timeZone,
    times: sumTimes(rows),
    people: await peopleWithTimes(householdId, { choreId: chore.id }, rows),
    options: optionTimes(chore.options, rows, lastTimes),
    days,
  }
}

module.exports = { statsForChore }
