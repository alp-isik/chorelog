// The words on How often and on a chore's page: the counts, the empty periods,
// and the comparison with the period before.

// What a page says when nothing was logged in the period.
export const EMPTY_TEXTS = {
  all: 'Nothing logged yet.',
  year: 'Nothing logged yet this year.',
  month: 'Nothing logged yet this month.',
  week: 'Nothing logged yet this week.',
  'last-week': 'Nothing logged last week.',
  range: 'Nothing logged on these days.',
}

const PERSON_EMPTY_ENDS = {
  all: 'no chores yet',
  year: 'no chores this year',
  month: 'no chores this month',
  week: 'no chores this week',
  'last-week': 'no chores last week',
  range: 'no chores on these days',
}

// "Nora has no chores this week.", or for the person who looks: "You have ...".
export function personEmptyText(name, isYou, period) {
  let verb = isYou ? 'have' : 'has'
  if (period === 'last-week') {
    verb = 'had'
  }
  return `${isYou ? 'You' : name} ${verb} ${PERSON_EMPTY_ENDS[period]}.`
}

export function timesText(count) {
  return count === 1 ? '1 time' : `${count} times`
}

export function choresDoneText(count) {
  return count === 1 ? '1 chore done' : `${count} chores done`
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
function previousName({ period, since, until }) {
  if (period === 'range') {
    const days = Math.round((new Date(until) - new Date(since)) / DAY_MS)
    return days === 1 ? 'the day before' : `the ${days} days before`
  }
  if (period === 'last-week') {
    return 'the week before'
  }
  return `the same part of last ${period}`
}

// "4 more than the same part of last week." total: the chores done in the period
// of stats (GET /stats), which has a period before.
export function comparisonText(stats, total) {
  const difference = total - stats.previous.times
  const before = previousName(stats)
  if (difference > 0) {
    return `${difference} more than ${before}.`
  }
  if (difference < 0) {
    return `${-difference} fewer than ${before}.`
  }
  return `As many as ${before}.`
}
