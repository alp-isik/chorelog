// How much of a chore was done today, by everyone, for its row in the list of all chores or in "Your
// usual".

import { roomsToCount } from '../rooms/roomsOfChore'
import { lastHere } from './lastHereLog'

// Null: nothing today. { part }: some of its rooms (see lastHere). { logs }: all of them. {}: a
// chore that has no rooms to count was done. isOfToday(log): see ChoreRow. onlyRooms: the ones that one
// tap logs, or null for all.
export function howMuchToday(task, home, isOfToday, onlyRooms = null) {
  // Without the rooms, nobody knows if one log was for all of them.
  if (!onlyRooms && task.roomScope === 'home' && !home.isKnown && task.lastByRoom?.length > 0) {
    return null
  }
  const rooms = onlyRooms ?? roomsToCount(task, home)
  if (rooms.length === 0) {
    const isDone = task.lastLoggedBy && isOfToday({ completedAt: task.lastLoggedAt })
    return isDone ? {} : null
  }
  const last = lastHere(task, rooms, isOfToday)
  if (last?.doneToday) {
    return { logs: last.doneToday }
  }
  return last?.part ? { part: last.part } : null
}
