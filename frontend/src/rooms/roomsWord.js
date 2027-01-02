// The words for a number of rooms of a chore: "2 bathrooms left".

import { roomKindName } from './kindName'
import { placeWords, roomName } from './placeText'
import { asksWhichRoom, roomsForChore } from './roomsOfChore'

// "bathrooms" for a chore of one kind of room, else "rooms".
export function roomsWord(chore) {
  const name = chore.roomScope === 'kind' ? roomKindName(chore.roomKind) : 'room'
  return `${name.replace(/y$/, 'ie')}s`
}

// "9 rooms left", or the name of the last one: "Living room left".
export function roomsLeftText(chore, rooms, home) {
  const words = rooms.length > 1 ? `${rooms.length} ${roomsWord(chore)}` : roomName(rooms[0], home)
  return `${words} left`
}

// For a chore that stands under more than one room: "Both bathrooms", "All 3 bathrooms", or
// "Bedroom, Kids' room" when the kinds differ. Else ''.
export function sharedRoomsText(chore, home) {
  if (!asksWhichRoom(chore, home)) {
    return ''
  }
  const rooms = roomsForChore(chore, home)
  if (rooms.some(({ kind }) => kind !== chore.roomKind)) {
    return placeWords(rooms, home)
  }
  return `${rooms.length === 2 ? 'Both' : `All ${rooms.length}`} ${roomsWord(chore)}`
}
