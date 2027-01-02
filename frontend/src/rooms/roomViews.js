// The chores by where they are done: which rooms a pick on the Chores page stands for, and which
// chores belong there. home: what useHome returns.

import { fullRoomName } from './placeText'
import { roomsForChore } from './roomsOfChore'
import { isOutside } from './roomKinds'

// The id of a pick. The rest is in choreViews.js.
export const roomView = ({ id }) => `room-${id}`

// Everything on no floor: the whole home, the categories, and a room that has no floor.
export const REST = 'rest'

// A whole floor. id: null for the rooms that have none.
export const floorView = ({ id }) => (id === null ? REST : `floor-${id}`)

// The ones of these rooms that a chore belongs to, or none for one of the whole home and one without
// a room.
function ownRooms(chore, rooms) {
  return chore.roomScope === 'home' ? [] : roomsForChore(chore, { rooms })
}

// The picked room: { name, artName, picture, rooms }, or null for every other view and for one that is gone.
// artName, picture: see CategoryHeading. rooms: a list with only this room.
export function pickedPlace(view, home) {
  const room = home.rooms.find((one) => roomView(one) === view)
  if (!room) {
    return null
  }
  return {
    name: fullRoomName(room, home),
    artName: room.name,
    picture: room.picture,
    rooms: [room],
  }
}

// The chores of a picked place, a list of { chore, rooms }: first the ones that belong to its rooms, then
// the ones of the whole home. rooms: where a log there is for.
export function choresOfPlace(chores, place) {
  const own = chores
    .map((chore) => ({ chore, rooms: ownRooms(chore, place.rooms) }))
    .filter(({ rooms }) => rooms.length > 0)
  return [...own, ...choresOfWholeHome(chores, place.rooms)]
}

// The chores of the whole home in these rooms, in the same shape. None in a place outside: nobody mops
// the garden. "Pick rooms" in the log sheet still has it.
export function choresOfWholeHome(chores, rooms) {
  if (rooms.every(({ name }) => isOutside(name))) {
    return []
  }
  return chores.filter(({ roomScope }) => roomScope === 'home').map((chore) => ({ chore, rooms }))
}

export function isInPlace(chore, place) {
  return choresOfPlace([chore], place).length > 0
}
