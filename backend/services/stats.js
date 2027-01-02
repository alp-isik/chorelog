// How often each chore was done in a period and by whom, and the total of the period before. The
// numbers of one chore are in choreStats.js, those of a room in roomStats.js.

const { Op } = require('sequelize')
const { DateTime } = require('luxon')
const { Chore, Log } = require('../models')
const { countTimes } = require('./countTimes')
const { findHousehold } = require('./findHousehold')
const { PAST_PERIODS, checkPeriod, readPeriod, doneAtWhere } = require('./period')
const { sharingNameInHousehold } = require('./sharedNames')
const { findChoresOf, sumTimes, timesPerChore } = require('./statsParts')

const STEPS = {
  day: { days: 1 },
  week: { weeks: 1 },
  month: { months: 1 },
  year: { years: 1 },
}

// A household with no log before the period has nothing to compare with.
async function hasLogsBefore(householdId, since) {
  const log = await Log.findOne({
    attributes: ['id'],
    where: { doneAt: { [Op.lt]: since } },
    include: [{ model: Chore, as: 'chore', attributes: [], where: { householdId } }],
  })
  return log !== null
}

// The period before, as long as this one. For today: yesterday up to the same time. For this
// week: last week up to the same day and time. For last week or last month: all of the one before
// it. For a range: the same number of days just before it. Counted in days, not in hours: a day when
// the clocks change has 23 or 25.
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

// period, from and to: see period.js. chores: the ones done in the period, with how often each
// person did them. previous is null for all time, and when the household has no log before the
// period.
async function statsForHousehold(householdId, period = 'week', from = null, to = null) {
  checkPeriod(period, from, to)

  const household = await findHousehold(householdId)
  const current = readPeriod(period, from, to, household.timeZone)
  const canCompare = current.since !== null && (await hasLogsBefore(householdId, current.since))
  const previous = canCompare
    ? previousPeriod(period, current, new Date(), household.timeZone)
    : null

  const [rows, previousRows] = await Promise.all([
    countTimes(householdId, doneAtWhere(current), ['choreId', 'userId']),
    previous ? countTimes(householdId, doneAtWhere(previous), ['choreId']) : [],
  ])
  const [chores, sharing] = await Promise.all([
    findChoresOf(householdId, rows),
    sharingNameInHousehold(householdId),
  ])

  return {
    period,
    ...current,
    timeZone: household.timeZone,
    previous: previous && { ...previous, times: sumTimes(previousRows) },
    chores: timesPerChore(chores, rows, sharing),
  }
}

module.exports = { statsForHousehold }
