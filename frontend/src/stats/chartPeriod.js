// The period that History shows: a week, a month or a year around any day, or all time. The pick is in
// the address (?chart=month&day=2026-07-01), so Back and a reload keep it. No pick: this month. The
// other pages have usePeriod (period/period.js), which has no older week or month to step to.

import { useLocation, useSearchParams } from 'react-router'
import { PERIODS } from '../period/period'
import { dateInWords, dayBefore, daysBefore, noonOf, yearIfOther } from '../time/time'

const KINDS = ['all', 'year', 'month', 'week']

// Not kinds of their own: they are the month and the week that one tap on the arrow back from this
// one opens, with the same address.
const JUST_ENDED = { lastMonth: 'month', lastWeek: 'week' }

// The list of periods, without the ones that the chart does not have.
export const CHART_CHOICES = Object.entries(PERIODS).filter(
  ([value]) => KINDS.includes(value) || Object.hasOwn(JUST_ENDED, value),
)

const DAY = /^2\d{3}-\d{2}-\d{2}$/

function isRealDay(day) {
  return DAY.test(day) && !isNaN(noonOf(day)) && noonOf(day).toISOString().startsWith(day)
}

// { from, to }: the first and the last day. All time has no limits: null.
export function daysOf(kind, day) {
  const [year, month] = day.split('-').map(Number)
  if (kind === 'week') {
    const sinceMonday = (noonOf(day).getUTCDay() + 6) % 7
    const from = daysBefore(day, sinceMonday)
    return { from, to: daysBefore(from, -6) }
  }
  if (kind === 'month') {
    const nextMonth = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10)
    return { from: `${day.slice(0, 7)}-01`, to: dayBefore(nextMonth) }
  }
  if (kind === 'year') {
    return { from: `${year}-01-01`, to: `${year}-12-31` }
  }
  return { from: null, to: null }
}

// '?person=2&chart=month&day=2026-07-01', or '' for this month of everyone: History, and How often
// on the way back to it.
export function listSearch(person, { chart, day }) {
  const query = new URLSearchParams({
    ...(person && { person }),
    ...(chart && { chart }),
    ...(day && { day }),
  })
  return query.size > 0 ? `?${query}` : ''
}

// What stands in the address: { chart, day }, each null when it is not there or wrong.
function askedIn(params, todayKey) {
  const chart = params.get('chart')
  const day = params.get('day')
  if (!KINDS.includes(chart)) {
    return { chart: null, day: null }
  }
  return { chart, day: isRealDay(day) && day <= todayKey ? day : null }
}

// The last day of the week or month before this one, as the arrow back gives it.
function lastDayBeforeThis(kind, todayKey) {
  return dayBefore(daysOf(kind, todayKey).from)
}

// Returns { kind, day, from, to, isNow, justEnded, asked, pick }. day: null when today is in the
// days. justEnded: 'lastWeek' or 'lastMonth' when the days are that one, or null.
export function useChartPeriod(todayKey) {
  const { state } = useLocation()
  const [params, setParams] = useSearchParams()
  const asked = askedIn(params, todayKey)
  const kind = asked.chart ?? 'month'
  const { from, to } = daysOf(kind, asked.day ?? todayKey)
  const isNow = kind === 'all' || to >= todayKey
  const justEnded =
    Object.keys(JUST_ENDED).find(
      (name) => JUST_ENDED[name] === kind && to === lastDayBeforeThis(kind, todayKey),
    ) ?? null

  function pick(chart, day = null) {
    if (Object.hasOwn(JUST_ENDED, chart)) {
      const past = JUST_ENDED[chart]
      pick(past, lastDayBeforeThis(past, todayKey))
      return
    }
    const next = new URLSearchParams(params)
    next.set('chart', chart)
    if (day && daysOf(chart, day).to < todayKey) {
      next.set('day', day)
    } else {
      next.delete('day')
    }
    setParams(next, { replace: true, state })
  }

  return { kind, day: isNow ? null : asked.day, from, to, isNow, justEnded, asked, pick }
}

function dayText(day, options) {
  return dateInWords(noonOf(day), { day: 'numeric', timeZone: 'UTC', ...options })
}

// "6 to 12 Jul", "29 Jun to 5 Jul", or one day, with the year when it is another one. month: 'short'
// or 'long'.
export function rangeText({ from, to }, todayKey, month = 'short') {
  const last = dayText(to, { month, year: yearIfOther(to, todayKey) })
  if (from === to) {
    return last
  }
  if (from.slice(0, 7) === to.slice(0, 7)) {
    // An American phone says "Jul 6 to 12".
    const monthIsFirst = !/^\d/.test(last)
    return monthIsFirst
      ? last.replace(/\d+/, `${Number(from.slice(8))} to ${Number(to.slice(8))}`)
      : `${Number(from.slice(8))} to ${last}`
  }
  return `${dayText(from, { month, year: yearIfOther(from, to) })} to ${last}`
}

// The heading: "This month", "Last month", "July", "July 2025", "2025" or "6 to 12 Jul".
export function periodTitle({ kind, from, to, isNow, justEnded }, todayKey) {
  if (isNow) {
    return PERIODS[kind]
  }
  if (justEnded) {
    return PERIODS[justEnded]
  }
  if (kind === 'year') {
    return from.slice(0, 4)
  }
  if (kind === 'month') {
    const year = yearIfOther(from, todayKey)
    return dateInWords(noonOf(from), { month: 'long', year, timeZone: 'UTC' })
  }
  return rangeText({ from, to }, todayKey)
}
