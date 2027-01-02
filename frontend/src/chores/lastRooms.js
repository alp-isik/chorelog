// The rooms that one tap logs in "Your usual": the ones that this person did the last time, so who
// always vacuums downstairs gets no points for the bedroom.

import { roomsForChore, sameRooms } from '../rooms/roomsOfChore'
import { dayKey } from '../time/time'

// logs: of the whole household, with their rooms. Returns the rooms of this person's last day with the
// chore, [{ id, name, floorName }], or null: never logged, the whole home, or a log without rooms. A
// day and not one log, as two floors one after the other are two logs.
export function roomsOfLastDay(logs, choreId, userId, timeZone) {
  const mine = logs.filter((log) => log.chore.id === choreId && log.user.id === userId)
  const days = mine.map((log) => dayKey(new Date(log.doneAt), timeZone))
  const lastDay = days.toSorted().at(-1)
  const ofLastDay = mine.filter((_, index) => days[index] === lastDay)
  if (ofLastDay.some((log) => log.isWholeHome)) {
    return null
  }
  const rooms = new Map(ofLastDay.flatMap((log) => log.rooms ?? []).map((room) => [room.id, room]))
  return rooms.size > 0 ? [...rooms.values()] : null
}

// The same rooms in the home of now, or null when one tap is for the whole home. While the home loads,
// they are the ones of the log: one tap never waits.
export function roomsOfUsual(chore, lastRooms, home) {
  if (!lastRooms || chore.roomScope !== 'home') {
    return null
  }
  if (!home.isKnown) {
    return lastRooms
  }
  const rooms = home.rooms.filter(({ id }) => lastRooms.some((room) => room.id === id))
  return rooms.length === 0 || sameRooms(rooms, roomsForChore(chore, home)) ? null : rooms
}
