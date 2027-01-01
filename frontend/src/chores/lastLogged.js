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
export function lastLoggedIn(task, home, onlyRooms = null) {
  const times = logsIn(task, onlyRooms ?? roomsToCount(task, home)).map(
    ({ completedAt }) => completedAt,
  )
  return times.toSorted((a, b) => new Date(b) - new Date(a))[0] ?? task.lastLoggedAt
}

function isLongAgo(isoText, timeZone) {
  return dayKey(new Date(isoText), timeZone) <= daysBefore(today(timeZone), WHILE_DAYS)
}

// What waits of a chore: null when it was done in the last 7 days, in all of its rooms. Else
// { rooms, lastLoggedAt }. rooms: the ones that were not done since, when others were, else null:
// all of it waits. lastLoggedAt: the oldest last log of what waits, or null without one.
export function whatWaits(task, home, timeZone) {
  const rooms = roomsToCount(task, home)
  // A log from before the home had rooms says nothing about them.
  if (rooms.length === 0 || !task.lastByRoom?.length) {
    const isDone = task.lastLoggedAt && !isLongAgo(task.lastLoggedAt, timeZone)
    return isDone ? null : { rooms: null, lastLoggedAt: task.lastLoggedAt }
  }
  const logs = logsIn(task, rooms)
  const old = logs.filter(({ completedAt }) => isLongAgo(completedAt, timeZone))
  const recent = new Set(logs.filter((log) => !old.includes(log)).map(({ roomId }) => roomId))
  const left = rooms.filter(({ id }) => !recent.has(id))
  if (left.length === 0) {
    return null
  }
  const [oldest] = old
    .map(({ completedAt }) => completedAt)
    .toSorted((a, b) => new Date(a) - new Date(b))
  return { rooms: left.length < rooms.length ? left : null, lastLoggedAt: oldest ?? null }
}

// "Not done in a while": { logged, neverLogged }, the chores of which something waits. The oldest log
// of what waits first, then the ones with only rooms that were never done. Apart: the chores that
// nobody ever logged, in the order of the list.
export function notDoneInAWhile(tasks, home, timeZone) {
  const waiting = tasks
    .map((task) => ({ task, waits: whatWaits(task, home, timeZone) }))
    .filter(({ waits }) => waits)
  const isNever = ({ waits }) => !waits.rooms && !waits.lastLoggedAt
  const timeOf = ({ waits }) => (waits.lastLoggedAt ? lastLoggedTime(waits) : Infinity)
  const logged = waiting.filter((one) => !isNever(one))
  // Two times of Infinity have no difference to sort by.
  logged.sort((a, b) => (timeOf(a) === timeOf(b) ? 0 : timeOf(a) - timeOf(b)))
  return {
    logged: logged.map(({ task }) => task),
    neverLogged: waiting.filter(isNever).map(({ task }) => task),
  }
}
