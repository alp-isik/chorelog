// The periods the points and the stats count logs in: today, this week (from
// Monday) or month, the last one of each, this year, all time, or a range of days. The days
// start in the household's time zone, so everyone in it sees the same totals.

const { Op } = require('sequelize')
const { DateTime } = require('luxon')
const AppError = require('../utils/AppError')

const PERIODS = ['day', 'week', 'lastWeek', 'month', 'lastMonth', 'year', 'all', 'range']
// The periods that are over: the whole week or month before this one.
const PAST_PERIODS = { lastWeek: 'week', lastMonth: 'month' }
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
// Older days are typing mistakes, like older logs. Later ones would run past the
// dates the database can store (year 9999).
const FIRST_RANGE_DAY = '2000-01-01'
const LAST_RANGE_DAY = '2999-12-31'

// new Date() turns a day that does not exist, like 2026-02-31, into
// one in the next month, and 2026-13-01 into no date at all.
function isRealDay(text) {
  const day = text.slice(0, 10) // "YYYY-MM-DD"
  const parsed = new Date(`${day}T00:00:00Z`)
  if (isNaN(parsed)) {
    return false
  }
  return parsed.toISOString().slice(0, 10) === day
}

// A day like "2026-12-01" that exists in the calendar (not "2026-02-30"), from 2000 to 2999.
function isDateText(text) {
  if (typeof text !== 'string' || !DATE_PATTERN.test(text)) {
    return false
  }
  if (text < FIRST_RANGE_DAY || text > LAST_RANGE_DAY) {
    return false
  }
  return isRealDay(text)
}

// Refuses a wrong period before any query runs. A range needs from and to as days
// ("2026-12-01"). Two texts in this form sort like their dates.
function checkPeriod(period, from, to) {
  if (!PERIODS.includes(period)) {
    throw new AppError(
      400,
      'period must be day, week, lastWeek, month, lastMonth, year, all or range.',
    )
  }
  if (period !== 'range') {
    return
  }
  if (!isDateText(from) || !isDateText(to) || from > to) {
    throw new AppError(
      400,
      'from and to must be dates like 2026-12-01 from the years 2000 to 2999, and from must not be after to.',
    )
  }
}

// The logs a period counts, as completedAt >= since and < until. null: no limit on that side.
// day (today), week, month and year run from the start of this one. lastWeek
// and lastMonth end where this one starts. A range runs from the start of its first day to the
// start of the day after its last one, so both days count in full.
//
// startOf('day'): some zones skip the hour after midnight when the clocks change. That day starts
// at 01:00, and one day later is then 01:00 too.
function readPeriod(period, from, to, timeZone) {
  if (period === 'all') {
    return { since: null, until: null }
  }
  if (period === 'range') {
    const since = DateTime.fromISO(from, { zone: timeZone })
    const until = DateTime.fromISO(to, { zone: timeZone }).plus({ days: 1 }).startOf('day')
    return { since: since.toJSDate(), until: until.toJSDate() }
  }
  const now = DateTime.now().setZone(timeZone)
  if (Object.hasOwn(PAST_PERIODS, period)) {
    const unit = PAST_PERIODS[period]
    const until = now.startOf(unit)
    const since = until.minus({ [unit]: 1 }).startOf('day')
    return { since: since.toJSDate(), until: until.toJSDate() }
  }
  const since = now.startOf(period)
  return { since: since.toJSDate(), until: null }
}

// The start of the day with this moment.
function dayStart(moment, timeZone) {
  return DateTime.fromJSDate(moment, { zone: timeZone }).startOf('day').toJSDate()
}

// The where for completedAt in a period from readPeriod, or {} for all time.
function completedAtWhere({ since, until }) {
  if (!since && !until) {
    return {}
  }
  const completedAt = {}
  if (since) {
    completedAt[Op.gte] = since
  }
  if (until) {
    completedAt[Op.lt] = until
  }
  return { completedAt }
}

module.exports = {
  PAST_PERIODS,
  isRealDay,
  isDateText,
  checkPeriod,
  readPeriod,
  dayStart,
  completedAtWhere,
}
