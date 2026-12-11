// The numbers on the profile page, worked out from the user's own logs.
// usualChores also gives "Your usual" on the chores page.
// A "day" is a day in the household's time zone, like the points week.

// "2026-12-08": the calendar day a moment falls on in a time zone.
export function dayKey(date, timeZone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

// The day before, on the calendar. Not "24 hours earlier": a day with a
// clock change has 23 or 25 hours.
export function dayBefore(key) {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10)
}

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

// The last 7 days, oldest first: { key, weekday, logged }.
export function lastSevenDays(logs, timeZone, now = new Date()) {
  const days = loggedDays(logs, timeZone)
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' })
  const result = []
  let key = dayKey(now, timeZone)
  for (let i = 0; i < 7; i += 1) {
    const [year, month, day] = key.split('-').map(Number)
    const noon = new Date(Date.UTC(year, month - 1, day, 12))
    result.unshift({ key, weekday: weekday.format(noon), logged: days.has(key) })
    key = dayBefore(key)
  }
  return result
}

// "Your usual", on the profile and on top of the chore list: the chores
// logged at least twice in the last 30 days, most first: [{ id, name,
// times }]. A tie goes by name, so the order stays the same. Both pages
// leave out the archived chores, then show the first USUAL_COUNT: the
// chores page keeps those in its active list, the profile those whose logs
// say isActive.
export const USUAL_DAYS = 30
export const USUAL_COUNT = 3
const USUAL_MIN_TIMES = 2
const DAY_MS = 24 * 60 * 60 * 1000

export function usualChores(logs, now = new Date()) {
  const since = now.getTime() - USUAL_DAYS * DAY_MS
  const byTask = new Map()
  for (const log of logs) {
    if (new Date(log.completedAt).getTime() < since) {
      continue
    }
    const entry = byTask.get(log.task.id) ?? { id: log.task.id, name: log.task.name, times: 0 }
    entry.times += 1
    byTask.set(log.task.id, entry)
  }
  return [...byTask.values()]
    .filter((entry) => entry.times >= USUAL_MIN_TIMES)
    .sort((a, b) => b.times - a.times || a.name.localeCompare(b.name))
}

const ORDINAL_ENDINGS = { one: 'st', two: 'nd', few: 'rd', other: 'th' }
const ordinalRules = new Intl.PluralRules('en-US', { type: 'ordinal' })

// "2nd of 3". People with the same points share a place. null with no
// points: "1st of 3" with 0 points says nothing.
export function placeText(members, userId) {
  const me = members.find((member) => member.id === userId)
  if (!me || me.points === 0) {
    return null
  }
  const place = 1 + members.filter((member) => member.points > me.points).length
  return `${place}${ORDINAL_ENDINGS[ordinalRules.select(place)]} of ${members.length}`
}
