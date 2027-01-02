// The words about the points and the streaks.

import { dateInWords, noonOf, yearIfOther } from '../time/time'

// What a page says when nobody has points in the period.
export const EMPTY_TEXTS = {
  all: 'No points yet.',
  year: 'No points yet this year.',
  month: 'No points yet this month.',
  lastMonth: 'No points last month.',
  week: 'No points yet this week.',
  lastWeek: 'No points last week.',
  day: 'No points yet today.',
  range: 'No points on these days.',
}

export function daysText(days) {
  return days === 1 ? '1 day' : `${days} days`
}

// "12 days in a row", or for 0: "No streak now". On a day off with no log: "12 days in a row, waits".
// person: { streak, days } from /household/streaks. Today is the last of the days.
export function streakText({ streak, days }) {
  if (streak === 0) {
    return 'No streak now'
  }
  const today = days.at(-1)
  const waits = today.off && !today.logged
  return `${daysText(streak)} in a row${waits ? ', waits' : ''}`
}

// "November" for "2026-11", with the year when it is not the year of today
// ("2026-12-22").
export function monthText(month, today) {
  return dateInWords(noonOf(`${month}-01`), {
    month: 'long',
    year: yearIfOther(month, today),
    timeZone: 'UTC',
  })
}
