// The period a page counts logs in: all time, this year, month or week, today,
// or a range of days. The points (the note on Chores and the Points page),
// How often and a chore's page share it. The days start in the household's
// time zone, as the API counts them.

import { useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { keepOnPhone, readFromPhone } from '../browser/phoneMemory'
import { dateInWords, dayKey, daysBefore, noonOf, today } from '../time/time'

// The one list of periods, from big to small, then the days picked by hand.
// The same words on every page (PeriodHeading).
export const PERIODS = {
  all: 'All time',
  year: 'This year',
  month: 'This month',
  week: 'This week',
  day: 'Today',
  range: 'Pick dates',
}

// The days that the choice of dates opens on: the last 7 days in the household's
// time zone, today included, as the date fields and the API write them.
function lastSevenDaysRange(timeZone) {
  const to = today(timeZone)
  return { from: daysBefore(to, 6), to }
}

// A day outside these years is a typing mistake, also one on its way to the
// right year (0002, 0020, 0202, or 20261 in a field that takes 5 digits),
// so it is not sent. The API takes the same years.
export const EARLIEST_DAY = '2000-01-01'
export const LATEST_DAY = '2999-12-31'
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function isDayInYears(day) {
  if (!DAY_PATTERN.test(day)) {
    return false
  }
  if (day < EARLIEST_DAY || day > LATEST_DAY) {
    return false
  }
  // new Date() turns 2026-02-30 into 2 March, and 2026-13-01 into no date at all.
  const date = noonOf(day)
  return !isNaN(date) && date.toISOString().startsWith(day)
}

// What is wrong with a range of days, or null. Two dates in the YYYY-MM-DD
// form sort like the days.
function findRangeError({ from, to }) {
  if (from === '' || to === '') {
    return 'Pick a first and a last day.'
  }
  if (!isDayInYears(from) || !isDayInYears(to)) {
    return 'Pick days from the years 2000 to 2999.'
  }
  if (from > to) {
    return 'The first day must not be after the last day.'
  }
  return null
}

// The page opens on start (all time), or with rememberAs (a name in
// phoneMemory.js) on what this person (userId) picked last on this phone. That
// is never a range of days: next time, its old numbers would look wrong. The
// pick is in the page's address, so Back and a reload keep it. The rest of the
// address stays (?person=2). closeRange goes back from the days to the period
// picked before them.
// query is the part of the API address for the period, with the last range that
// has no mistake: its numbers stay on screen while a date field is wrong.
export function usePeriod(timeZone, { rememberAs, userId, start = 'all' } = {}) {
  const { state } = useLocation()
  const [params, setParams] = useSearchParams()
  const asked = params.get('period')
  const remembered = rememberAs ? readFromPhone(rememberAs, userId) : undefined
  const period = [asked, remembered].find((value) => Object.hasOwn(PERIODS, value)) ?? start
  const [beforeRange, setBeforeRange] = useState(() =>
    Object.hasOwn(PERIODS, remembered) && remembered !== 'range' ? remembered : start,
  )
  const [typedRange, setTypedRange] = useState(() => {
    const range = { from: params.get('from') ?? '', to: params.get('to') ?? '' }
    return findRangeError(range) ? lastSevenDaysRange(timeZone) : range
  })
  const [lastValidRange, setLastValidRange] = useState(typedRange)

  function pick(value, range) {
    const next = new URLSearchParams(params)
    next.set('period', value)
    next.delete('from')
    next.delete('to')
    if (value === 'range') {
      next.set('from', range.from)
      next.set('to', range.to)
    }
    setParams(next, { replace: true, state })
  }

  function setPeriod(value) {
    if (value === 'range' && period !== 'range') {
      setBeforeRange(period)
    }
    if (rememberAs && value !== 'range') {
      keepOnPhone(rememberAs, userId, value)
    }
    pick(value, lastValidRange)
  }

  function closeRange() {
    setPeriod(beforeRange)
  }

  function updateRange(name, value) {
    const next = { ...typedRange, [name]: value }
    setTypedRange(next)
    if (!findRangeError(next)) {
      setLastValidRange(next)
      pick('range', next)
    }
  }

  let query = `period=${period}`
  if (period === 'range') {
    query = `period=range&from=${lastValidRange.from}&to=${lastValidRange.to}`
  }

  return {
    period,
    setPeriod,
    closeRange,
    typedRange,
    updateRange,
    rangeError: period === 'range' ? findRangeError(typedRange) : null,
    query,
  }
}

// since and until: of a period, as the API sends them. null: no limit on that side.
export function isInPeriod(time, { since, until }) {
  const at = new Date(time)
  return (!since || at >= new Date(since)) && (!until || at < new Date(until))
}

// "Since Monday 7 Dec", "On Monday 7 Dec" for today or one day, or "From Monday
// 7 Dec to Wednesday 9 Dec", read in the household's time zone, with the year when it is
// not this one. until is the start of the day after the range. All time needs no words:
// its heading says it.
export function periodText({ period, since, until, timeZone }, now = new Date()) {
  if (!since) {
    return ''
  }
  const yearOf = (date) => dayKey(date, timeZone).slice(0, 4)
  const inWords = (date) =>
    dateInWords(date, {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: yearOf(date) === yearOf(now) ? undefined : 'numeric',
      timeZone,
    })
  const first = inWords(new Date(since))
  if (period === 'day') {
    return `On ${first}.`
  }
  if (!until) {
    return `Since ${first}.`
  }
  // 1 ms before the next day is still the last day.
  const last = inWords(new Date(new Date(until).getTime() - 1))
  if (last === first) {
    return `On ${first}.`
  }
  return `From ${first} to ${last}.`
}
