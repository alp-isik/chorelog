// The words for the change from the period before, on Stats.

const DAY_MS = 24 * 60 * 60 * 1000

// The period before, as the API counts it: the same part of the last week,
// month or year, or as many days just before a range.
export function previousName({ period, since, until }) {
  if (period === 'range') {
    const days = Math.round((new Date(until) - new Date(since)) / DAY_MS)
    return days === 1 ? 'the day before' : `the ${days} days before`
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
