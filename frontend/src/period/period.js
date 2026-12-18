// The period a page counts logs in: all time, this year, month or week, last
// week, or a range of days. The Household points, How often and a chore's page
// share it. The days start in the household's time zone, as the API counts them.

import { useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { keepOnPhone, readFromPhone } from '../phoneMemory'
import { dayBefore, dayKey } from '../tasks/time'

// From big to small, then the days picked by hand (a calendar button).
const LABELS = {
  all: 'All',
  year: 'Year',
  month: 'Month',
  week: 'Week',
  'last-week': 'Last week',
  range: 'Dates',
}

// The days the Dates choice opens on: the last 7 days in the household's
// time zone, today included, as the date fields and the API write them.
function lastSevenDaysRange(timeZone) {
  const to = dayKey(new Date(), timeZone)
  let from = to
  for (let i = 0; i < 6; i += 1) {
    from = dayBefore(from)
  }
  return { from, to }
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
  return true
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

// values: the periods to offer, like ['all', 'month', 'week', 'range'].
// The page opens on All, or with rememberAs (a name in phoneMemory.js) on what
// this person (userId) picked last on this phone. That is never a range of days:
// next time, its old numbers would look wrong. The pick is in the page's address,
// so Back and a reload keep it.
// query is the part of the API address for the period, with the last range that
// has no mistake: its numbers stay on screen while a date field is wrong.
export function usePeriod(values, timeZone, { rememberAs, userId } = {}) {
  const { state } = useLocation()
  const [params, setParams] = useSearchParams()
  const asked = params.get('period')
  const remembered = rememberAs ? readFromPhone(rememberAs, userId) : undefined
  const period = [asked, remembered].find((value) => values.includes(value)) ?? 'all'
  const [typedRange, setTypedRange] = useState(() => {
    const range = { from: params.get('from') ?? '', to: params.get('to') ?? '' }
    return findRangeError(range) ? lastSevenDaysRange(timeZone) : range
  })
  const [lastValidRange, setLastValidRange] = useState(typedRange)

  function pick(value, range) {
    setParams(value === 'range' ? { period: value, ...range } : { period: value }, {
      replace: true,
      state,
    })
  }

  function setPeriod(value) {
    if (rememberAs && value !== 'range') {
      keepOnPhone(rememberAs, userId, value)
    }
    pick(value, lastValidRange)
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
    choices: values.map((value) => ({ value, label: LABELS[value] })),
    period,
    setPeriod,
    typedRange,
    updateRange,
    rangeError: period === 'range' ? findRangeError(typedRange) : null,
    query,
  }
}

// "Since Monday 7 Dec", or "From Monday 7 Dec to Wednesday 9 Dec", read in
// the household's time zone. until is the start of the day after the range.
export function periodText({ since, until, timeZone }) {
  if (!since) {
    return 'Every log so far.'
  }
  const format = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    timeZone,
  })
  const first = format.format(new Date(since))
  if (!until) {
    return `Since ${first}.`
  }
  // 1 ms before the next day is still the last day.
  const last = format.format(new Date(new Date(until).getTime() - 1))
  if (last === first) {
    return `On ${first}.`
  }
  return `From ${first} to ${last}.`
}
