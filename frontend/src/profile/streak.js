// The streak on the profile page, worked out from the user's own logs. A "day"
// is a day in the household's time zone, like the points week.

import { dayBefore, dayKey, noonOf } from '../tasks/time'

function loggedDays(logs, timeZone) {
  return new Set(logs.map((log) => dayKey(new Date(log.completedAt), timeZone)))
}

// Days in a row with at least one log. Today without a log yet does not
// break the streak: it counts from yesterday until the day is over.
export function streakDays(logs, timeZone, now = new Date()) {
  const days = loggedDays(logs, timeZone)
  let day = dayKey(now, timeZone)
  if (!days.has(day)) {
    day = dayBefore(day)
  }
  let count = 0
  while (days.has(day)) {
    count += 1
    day = dayBefore(day)
  }
  return count
}

// The most days in a row with a log that there ever were.
export function longestStreak(logs, timeZone) {
  let longest = 0
  let count = 0
  let last = null
  // Texts like "2026-12-08" sort like their dates.
  for (const day of [...loggedDays(logs, timeZone)].sort()) {
    count = dayBefore(day) === last ? count + 1 : 1
    longest = Math.max(longest, count)
    last = day
  }
  return longest
}

// The last 7 days, oldest first: { key, weekday, logged }.
export function lastSevenDays(logs, timeZone, now = new Date()) {
  const days = loggedDays(logs, timeZone)
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' })
  const result = []
  let key = dayKey(now, timeZone)
  for (let i = 0; i < 7; i += 1) {
    result.unshift({ key, weekday: weekday.format(noonOf(key)), logged: days.has(key) })
    key = dayBefore(key)
  }
  return result
}
