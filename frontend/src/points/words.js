// The words about the points and the streaks.

import { dateInWords, noonOf } from '../time/time'

// What a page says when nobody has points in the period.
export const EMPTY_TEXTS = {
  all: 'No points yet.',
  year: 'No points yet this year.',
  month: 'No points yet this month.',
  week: 'No points yet this week.',
  day: 'No points yet today.',
  range: 'No points on these days.',
}

export function daysText(days) {
  return days === 1 ? '1 day' : `${days} days`
}

// "12 days in a row", or for 0: "No streak now".
export function streakText(streak) {
  return streak === 0 ? 'No streak now' : `${daysText(streak)} in a row`
}

// "November" for "2026-11", with the year when it is not the year of today
// ("2026-12-22").
export function monthText(month, today) {
  const year = month.slice(0, 4)
  return dateInWords(noonOf(`${month}-01`), {
    month: 'long',
    year: year === today.slice(0, 4) ? undefined : 'numeric',
    timeZone: 'UTC',
  })
}
