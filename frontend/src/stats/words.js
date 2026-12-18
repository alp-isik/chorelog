// The words on How often and on a chore's page: the counts, and the change from
// the period before.

// What a page says when nothing was logged in the period.
export const EMPTY_TEXTS = {
  all: 'Nothing logged yet.',
  year: 'Nothing logged yet this year.',
  month: 'Nothing logged yet this month.',
  week: 'Nothing logged yet this week.',
  'last-week': 'Nothing logged last week.',
  range: 'Nothing logged on these days.',
}

export function timesText(count) {
  return count === 1 ? '1 time' : `${count} times`
}

// "60%". A small part is never 0%, and only all of it is 100%.
export function percentText(part, total) {
  const percent = Math.round((part / total) * 100)
  if (percent === 0) {
    return 'under 1%'
  }
  if (percent === 100 && part < total) {
    return 'over 99%'
  }
  return `${percent}%`
}

const DAY_MS = 24 * 60 * 60 * 1000

// The period before, as the API counts it: the same part of the last week,
// month or year, the week before last week, or as many days just before a
// range.
export function previousName({ period, since, until }) {
  if (period === 'range') {
    const days = Math.round((new Date(until) - new Date(since)) / DAY_MS)
    return days === 1 ? 'the day before' : `the ${days} days before`
  }
  if (period === 'last-week') {
    return 'the week before'
  }
  return `the same part of last ${period}`
}

function sum(chores, field) {
  return chores.reduce((total, chore) => total + chore[field], 0)
}

// "23 chores done, 4 more than the same part of last week." All time has no
// period before: "23 chores done."
export function totalText(stats) {
  const total = sum(stats.chores, 'times')
  const done = total === 1 ? '1 chore done' : `${total} chores done`
  if (!stats.previous) {
    return `${done}.`
  }
  const difference = total - sum(stats.chores, 'previousTimes')
  const before = previousName(stats)
  if (difference > 0) {
    return `${done}, ${difference} more than ${before}.`
  }
  if (difference < 0) {
    return `${done}, ${-difference} fewer than ${before}.`
  }
  return `${done}, the same as ${before}.`
}
