// "Same as last time" in "Where" of the log sheet: who vacuums all but the bedroom would else tap
// every other room each week.

import { useFetch } from '../api/useFetch'
import { useAuth } from '../auth/useAuth'
import { roomsOfLastDay } from '../chores/lastRooms'
import { roomsForChore, sameRooms } from '../rooms/roomsOfChore'
import { dayKey } from '../time/time'

function isOneOf(places, rooms) {
  return places.some((place) => sameRooms(place.rooms, rooms))
}

// From the list of chores: is it worth to ask for the logs of the last day of this person? When others
// did some rooms on a later day, the list alone can't tell which rooms it had.
function mayHavePicked({ lastByRoom = [] }, user, places, all) {
  const days = lastByRoom.map(({ roomId, completedAt, userId, others = [] }) => ({
    id: roomId,
    day: dayKey(new Date(completedAt), user.group.timeZone),
    isMine: userId === user.id || others.some((other) => other.userId === user.id),
  }))
  const mine = days.filter(({ isMine }) => isMine)
  const lastDay = mine
    .map(({ day }) => day)
    .sort()
    .at(-1)
  const rooms = mine.filter(({ day }) => day === lastDay)
  if (rooms.length === 0 || sameRooms(rooms, all)) {
    return false
  }
  const hasNewer = days.some(({ day }) => day > lastDay)
  return hasNewer || !isOneOf(places, rooms)
}

// places: the whole home and the floors, which have a button. picked: the rooms picked one by one.
// isOn: false when the sheet starts on other rooms.
// Returns:
// - rooms: what this person did on their last day with the chore, as in "Your usual" (lastRooms.js),
//   without the rooms that are gone, or null: also when they are the picked ones.
// - keepsRoom: the choice is not there now, but can come or come back. Its place stays, so nothing
//   jumps.
// - isRefused: the answer has nothing to offer.
export function useLastRooms(task, home, places, picked, isOn) {
  const { user } = useAuth()
  const asks =
    isOn &&
    task.roomScope === 'home' &&
    mayHavePicked(task, user, places, roomsForChore(task, home))
  const newest = useFetch(asks ? `/tasks/${task.id}/completions` : null)
  if (!asks) {
    return { rooms: null, keepsRoom: false, isRefused: false }
  }
  if (!newest.data) {
    return { rooms: null, keepsRoom: !newest.error, isRefused: newest.error !== null }
  }
  const last = roomsOfLastDay(newest.data.completions, task.id, user.id, user.group.timeZone)
  const rooms = home.rooms.filter(({ id }) => last?.some((room) => room.id === id))
  if (rooms.length === 0 || isOneOf(places, rooms)) {
    return { rooms: null, keepsRoom: false, isRefused: true }
  }
  const isPicked = sameRooms(picked, rooms)
  return { rooms: isPicked ? null : rooms, keepsRoom: isPicked, isRefused: false }
}
