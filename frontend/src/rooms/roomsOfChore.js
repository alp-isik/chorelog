// Which rooms a log of a chore is for. home: what useHome returns.

import { isJustCounted, pointsLabel } from '../chores/chorePoints'
import { isRoomFor } from './roomKinds'

export function sameRooms(rooms, others) {
  const ids = new Set(others.map((room) => room.id))
  return rooms.length === ids.size && rooms.every((room) => ids.has(room.id))
}

// Without the rooms that nobody lives in, such as a balcony.
export function wholeHome(home) {
  return home.rooms.filter((room) => room.inWholeHome)
}

// A floor with only such rooms, like a basement, has all of them.
export function roomsOnFloor(floor, home) {
  const onFloor = home.rooms.filter((room) => room.floorId === floor.id)
  const livedIn = onFloor.filter((room) => room.inWholeHome)
  return livedIn.length > 0 ? livedIn : onFloor
}

// The rooms that this chore can be done in, or none for a chore without a place.
export function roomsForChore(chore, home) {
  if (chore.roomScope === 'home') {
    return wholeHome(home)
  }
  if (chore.roomScope === 'kind') {
    return home.rooms.filter((room) => isRoomFor(chore.roomKind, room))
  }
  if (chore.roomScope === 'room') {
    return home.rooms.filter((room) => room.id === chore.roomId)
  }
  return []
}

// The rooms to count when the app says how much of a chore is done, or none: a chore without a place,
// and one that has only one room, such as the kitchen, is done or not.
export function roomsToCount(chore, home) {
  const rooms = roomsForChore(chore, home)
  return chore.roomScope === 'home' || rooms.length > 1 ? rooms : []
}

// Two bathrooms: a log must say which one.
export function asksWhichRoom(chore, home) {
  return chore.roomScope === 'kind' && roomsForChore(chore, home).length > 1
}

// How many rooms one tap logs. 0: the log has no place, and gives the points of the chore.
export function roomsInOneTap(chore, home) {
  const { length } = roomsForChore(chore, home)
  return chore.roomScope === 'home' ? length : Math.min(length, 1)
}

// The points in the row of a chore: what one tap gives, "11 pts, 11 rooms" for more than one room.
// Nothing while the rooms load, and when they did not load, what one room gives.
export function tapPointsLabel(chore, home) {
  if (chore.roomScope !== 'home' || home.isKnown) {
    return pointsOfRooms(chore, roomsInOneTap(chore, home))
  }
  return home.isLoading ? '' : `${pointsLabel(chore, 1)} a room`
}

// The same for this many rooms.
export function pointsOfRooms(chore, count) {
  const points = pointsLabel(chore, count)
  return count > 1 && !isJustCounted(chore, count) ? `${points}, ${count} rooms` : points
}
