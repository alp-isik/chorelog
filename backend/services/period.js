// The periods the points and the stats count logs in: this week (from
// Monday), last week, this month or year, all time, or a range of days. The
// days start in the household's time zone, so everyone in it sees the same
// totals.

const { Op } = require('sequelize')
const { DateTime } = require('luxon')
const AppError = require('../utils/AppError')

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
// Older days are typing mistakes, like older logs. Later ones would run past the
// dates the database can store (year 9999).
const FIRST_RANGE_DAY = '2000-01-01'
const LAST_RANGE_DAY = '2999-12-31'

// new Date() turns a day that does not exist, like 2026-02-31, into
// one in the next month. This checks that the day exists.
function isRealDay(text) {
  const day = text.slice(0, 10) // "YYYY-MM-DD"
  const parsed = new Date(`${day}T00:00:00Z`)
  if (parsed.toISOString().slice(0, 10) === day) {
    return true
  }
  return false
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

// "week, month, all or range"
function listText(words) {
  return `${words.slice(0, -1).join(', ')} or ${words.at(-1)}`
}

// Refuse a period that is not in allowed, before any query runs. A range
// needs from and to as days ("2026-12-01"), from not after to. Two texts in
// the same YYYY-MM-DD form sort like their dates.
function checkPeriod(period, from, to, allowed) {
  if (!allowed.includes(period)) {
    throw new AppError(400, `period must be ${listText(allowed)}.`)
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
// week, month, year and day (today) start now in the time zone; last-week is the whole week
// before this one; a range runs from the start of from to the start of the day after to, so
// both days count in full.
function readPeriod(period, from, to, timeZone) {
  if (period === 'all') {
    return { since: null, until: null }
  }
  if (period === 'range') {
    const since = DateTime.fromISO(from, { zone: timeZone })
    const until = DateTime.fromISO(to, { zone: timeZone }).plus({ days: 1 })
    return { since: since.toJSDate(), until: until.toJSDate() }
  }
  const now = DateTime.now().setZone(timeZone)
  if (period === 'last-week') {
    const thisWeek = now.startOf('week')
    return { since: thisWeek.minus({ weeks: 1 }).toJSDate(), until: thisWeek.toJSDate() }
  }
  const since = now.startOf(period)
  return { since: since.toJSDate(), until: null }
}

// The where for completedAt in a period from readPeriod, or {} for all time.
function completedAtWhere({ since, until }) {
  const completedAt = {}
  if (since) {
    completedAt[Op.gte] = since
  }
  if (until) {
    completedAt[Op.lt] = until
  }
  if (!since && !until) {
    return {}
  }
  return { completedAt }
}

module.exports = { isRealDay, checkPeriod, readPeriod, completedAtWhere }
