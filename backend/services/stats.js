// How often each chore was done in a period and by whom, and the total of the period before. The
// numbers of one chore are in choreStats.js, those of a room in roomStats.js.

const { Op } = require('sequelize')
const { DateTime } = require('luxon')
const { Task, TaskCompletion } = require('../models')
const { countTimes } = require('./countTimes')
const { findGroup } = require('./findGroup')
const { PAST_PERIODS, checkPeriod, readPeriod, completedAtWhere } = require('./period')
const { sharingNameInGroup } = require('./sharedNames')
const { findChoresOf, sumTimes, timesPerChore } = require('./statsParts')

const STEPS = {
  day: { days: 1 },
  week: { weeks: 1 },
  month: { months: 1 },
  year: { years: 1 },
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
  const [chores, sharing] = await Promise.all([
    findChoresOf(groupId, rows),
    sharingNameInGroup(groupId),
  ])

  return {
    period,
    ...current,
    timeZone: group.timeZone,
    previous: previous && { ...previous, times: sumTimes(previousRows) },
    chores: timesPerChore(chores, rows, sharing),
  }
}

module.exports = { statsForGroup }
