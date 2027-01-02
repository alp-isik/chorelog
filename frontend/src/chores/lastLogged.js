// Sorts chores by when they were logged last (lastLoggedAt), and finds what waits for a week.

import { roomsToCount } from '../rooms/roomsOfChore'
import { dayKey, daysBefore, today } from '../time/time'
import { logsIn } from './lastHereLog'

// Most chores of a home come round once a week, so one of the last 7 days is not late.
const WHILE_DAYS = 7

export const NONE_FOR_A_WHILE = 'All done in the last 7 days. Nothing waits here.'

// In ms. Never logged sorts before every log.
export function lastLoggedTime(item) {
  if (!item.lastLoggedAt) {
    return -Infinity
  }
  return new Date(item.lastLoggedAt).getTime()
}

// The last log in one of its rooms, or for a chore without rooms, its last log. The whole home leaves
// out a balcony. onlyRooms: some of them, or null for all.
export function lastLoggedIn(chore, home, onlyRooms = null) {
  const times = logsIn(chore, onlyRooms ?? roomsToCount(chore, home)).map(({ doneAt }) => doneAt)
  return times.toSorted((a, b) => new Date(b) - new Date(a))[0] ?? chore.lastLoggedAt
}

function isLongAgo(isoText, timeZone) {
  return dayKey(new Date(isoText), timeZone) <= daysBefore(today(timeZone), WHILE_DAYS)
}

// What waits of a chore: null when it was done in the last 7 days, in all of its rooms. Else
// { rooms, lastLoggedAt }. rooms: the ones that were not done since, when others were, else null:
// all of it waits. lastLoggedAt: the oldest last log of what waits, or null without one.
export function whatWaits(chore, home, timeZone) {
  const rooms = roomsToCount(chore, home)
  // A log from before the home had rooms says nothing about them.
  if (rooms.length === 0 || !chore.lastByRoom?.length) {
    const isDone = chore.lastLoggedAt && !isLongAgo(chore.lastLoggedAt, timeZone)
    return isDone ? null : { rooms: null, lastLoggedAt: chore.lastLoggedAt }
  }
  const logs = logsIn(chore, rooms)
  const old = logs.filter(({ doneAt }) => isLongAgo(doneAt, timeZone))
  const recent = new Set(logs.filter((log) => !old.includes(log)).map(({ roomId }) => roomId))
  const left = rooms.filter(({ id }) => !recent.has(id))
  if (left.length === 0) {
    return null
  }
  const [oldest] = old.map(({ doneAt }) => doneAt).toSorted((a, b) => new Date(a) - new Date(b))
  return { rooms: left.length < rooms.length ? left : null, lastLoggedAt: oldest ?? null }
}

// "Not done in a while": { logged, neverLogged }, the chores of which something waits. The oldest log
// of what waits first, then the ones with only rooms that were never done. Apart: the chores that
// nobody ever logged, in the order of the list.
export function notDoneInAWhile(chores, home, timeZone) {
  const waiting = chores
    .map((chore) => ({ chore, waits: whatWaits(chore, home, timeZone) }))
    .filter(({ waits }) => waits)
  const isNever = ({ waits }) => !waits.rooms && !waits.lastLoggedAt
  const timeOf = ({ waits }) => (waits.lastLoggedAt ? lastLoggedTime(waits) : Infinity)
  const logged = waiting.filter((one) => !isNever(one))
  // Two times of Infinity have no difference to sort by.
  logged.sort((a, b) => (timeOf(a) === timeOf(b) ? 0 : timeOf(a) - timeOf(b)))
  return {
    logged: logged.map(({ chore }) => chore),
    neverLogged: waiting.filter(isNever).map(({ chore }) => chore),
  }
}
