// The words on How often and on a chore's page: the counts, the empty periods,
// and the comparison with the period before.

// What a page says when nothing was logged in the period.
export const EMPTY_TEXTS = {
  all: 'Nothing logged yet.',
  year: 'Nothing logged yet this year.',
  month: 'Nothing logged yet this month.',
  lastMonth: 'Nothing logged last month.',
  week: 'Nothing logged yet this week.',
  lastWeek: 'Nothing logged last week.',
  day: 'Nothing logged yet today.',
  range: 'Nothing logged on these days.',
}

const PERSON_EMPTY_ENDS = {
  all: 'no chores yet',
  year: 'no chores this year',
  month: 'no chores this month',
  lastMonth: 'no chores last month',
  week: 'no chores this week',
  lastWeek: 'no chores last week',
  day: 'no chores today',
  range: 'no chores on these days',
}

function whoHas(name, isYou) {
  return isYou ? 'You have' : `${name} has`
}

// "Nora has no chores this week.", or for the person who looks: "You have ...".
export function personEmptyText(name, isYou, period) {
  return `${whoHas(name, isYou)} ${PERSON_EMPTY_ENDS[period]}.`
}

// "Nora has no chores in November.", or without a name: "Nothing logged from 6 to 12 Jul." title:
// the days in words (periodTitle).
export function emptyPastText(kind, title, name, isYou) {
  const when = kind === 'week' ? `from ${title}` : `in ${title}`
  if (!name) {
    return `Nothing logged ${when}.`
  }
  return `${whoHas(name, isYou)} no chores ${when}.`
}

export function timesText(count) {
  return count === 1 ? '1 time' : `${count} times`
}

export function choresDoneText(count) {
  return count === 1 ? '1 chore done' : `${count} chores done`
}

// ["60%", "40%"] for the parts of one whole. The numbers add up to 100: each is rounded
// down, and the points that are left go to the parts that lost most. A small part is never
// 0%, and only all of it is 100%.
export function percentTexts(parts) {
  const total = parts.reduce((sum, part) => sum + part, 0)
  const percents = parts.map((part) => Math.floor((part * 100) / total))
  const left = 100 - percents.reduce((sum, percent) => sum + percent, 0)
  const byLoss = parts
    .map((part, index) => ({ index, lost: (part * 100) % total }))
    .sort((a, b) => b.lost - a.lost)
  for (const { index } of byLoss.slice(0, left)) {
    percents[index] += 1
  }

  return percents.map((percent, index) => {
    if (percent === 0) {
      return 'under 1%'
    }
    if (percent === 100 && parts[index] < total) {
      return 'over 99%'
    }
    return `${percent}%`
  })
}

const DAY_MS = 24 * 60 * 60 * 1000

// The period before, as the API counts it: the same part of yesterday, or of
// the last week, month or year, all of the one before last week or last month, or as many days
// just before a range.
function previousName({ period, since, until }) {
  if (period === 'range') {
    const days = Math.round((new Date(until) - new Date(since)) / DAY_MS)
    return days === 1 ? 'the day before' : `the ${days} days before`
  }
  if (period === 'day') {
    return 'the same part of yesterday'
  }
  if (period === 'lastWeek') {
    return 'the week before'
  }
  if (period === 'lastMonth') {
    return 'the month before'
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
