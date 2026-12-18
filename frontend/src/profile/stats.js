// The numbers on the profile page, worked out from the user's own logs.
// usualChores also gives "Your usual" on the chores page.
// A "day" is a day in the household's time zone, like the points week.

import { dayBefore, dayKey } from '../tasks/time'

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

// How often the chores in these logs were done: a log with an amount of 3
// counts as 3, like on Stats.
export function timesDone(logs) {
  return logs.reduce((total, log) => total + log.quantity, 0)
}

// "Your usual", on the profile and on top of the chore list: the chores
// logged at least twice in the last 30 days, most done first: [{ id, name,
// times }]. One log with a big amount is not usual yet, so the check counts
// logs. A tie goes by name. Both pages leave out the archived chores, keep the
// places of the last visit (keepPlaces), then show the first USUAL_COUNT: the
// chores page keeps the chores in its active list, the profile those whose
// logs say isActive.
export const USUAL_DAYS = 30
export const USUAL_COUNT = 6
// A chore passes the one above it when it was done this many times more.
const CLEARLY_AHEAD = 3
const USUAL_MIN_LOGS = 2
const DAY_MS = 24 * 60 * 60 * 1000

export function usualChores(logs, now = new Date()) {
  const since = now.getTime() - USUAL_DAYS * DAY_MS
  const logsByTask = new Map()
  for (const log of logs) {
    if (new Date(log.completedAt).getTime() < since) {
      continue
    }
    const taskLogs = logsByTask.get(log.task.id) ?? []
    logsByTask.set(log.task.id, [...taskLogs, log])
  }
  return [...logsByTask.values()]
    .filter((taskLogs) => taskLogs.length >= USUAL_MIN_LOGS)
    .map((taskLogs) => ({
      id: taskLogs[0].task.id,
      name: taskLogs[0].task.name,
      times: timesDone(taskLogs),
    }))
    .sort((a, b) => b.times - a.times || a.name.localeCompare(b.name))
}

// The same chores in the order of the last visit (lastIds), so a thumb that
// knows the place hits the right one. A chore that is new goes to the end.
// Then each one moves up past the chores it is clearly ahead of.
export function keepPlaces(usual, lastIds) {
  const known = lastIds
    .map((id) => usual.find((chore) => chore.id === id))
    .filter((chore) => chore !== undefined)
  const added = usual.filter((chore) => !lastIds.includes(chore.id))

  const ordered = []
  for (const chore of [...known, ...added]) {
    let place = ordered.length
    while (place > 0 && chore.times - ordered[place - 1].times >= CLEARLY_AHEAD) {
      place -= 1
    }
    ordered.splice(place, 0, chore)
  }
  return ordered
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
