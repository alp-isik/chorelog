// The places of the home where a chore can be done: the whole home, a kind of room, one room of a kind,
// or a room with a name of your own. home: what useHome returns.

import { fullRoomName, roomName, WHOLE_HOME } from './placeText'
import { isRoomFor, ROOM_KINDS } from './roomKinds'

export const NO_PLACE = { roomScope: 'none', roomKind: null, roomId: null }

// Only this room.
const placeOfOne = (room) => ({ ...NO_PLACE, roomScope: 'room', roomId: room.id })

// What a chore gets that is done in this room: any room of its kind, or only this one when the app
// does not know the kind.
export function placeOfRoom(room) {
  return room.kind ? { ...NO_PLACE, roomScope: 'kind', roomKind: room.kind } : placeOfOne(room)
}

// A kind of room, and after it each of its rooms when there are more: a chore can be only for the
// guest toilet. "Any bedroom" is for a kids' room too, which has a place of its own here.
function placesOfKind({ kind, name }, home) {
  const rooms = home.rooms.filter((room) => room.kind === kind)
  const ones = rooms.map((room) => ({
    id: `room ${room.id}`,
    name: fullRoomName(room, home),
    picture: room.picture,
    place: placeOfOne(room),
    oneOfKind: room,
  }))
  const isForMore = home.rooms.filter((room) => isRoomFor(kind, room)).length > 1
  // The only bathroom gives its picture. "Any bathroom" of two has the one by the name.
  const picture = isForMore ? null : rooms[0].picture
  return [
    { id: `kind ${kind}`, name, picture, place: placeOfRoom({ kind }) },
    ...(isForMore ? ones : []),
  ]
}

// The places that this home has, in their order: [{ id, name, picture, place, oneOfKind }]. place:
// the fields of a chore there. oneOfKind: the room, for one of two bathrooms.
export function placesOfHome(home) {
  if (home.rooms.length === 0) {
    return []
  }
  const kinds = ROOM_KINDS.filter(({ kind }) => home.rooms.some((room) => room.kind === kind))
  return [
    {
      id: 'home',
      name: WHOLE_HOME,
      picture: 'cleaning',
      place: { ...NO_PLACE, roomScope: 'home' },
    },
    ...kinds.flatMap((kind) => placesOfKind(kind, home)),
    ...home.rooms
      .filter((room) => !room.kind)
      .map((room) => ({
        id: `room ${room.id}`,
        name: roomName(room, home),
        picture: room.picture,
        place: placeOfRoom(room),
      })),
  ]
}

// The place of a chore, one of placesOfHome, or null when it has none in this home. A chore of the
// only bathroom stands under Bathroom, and one of a bedroom under Kids' room when that is the only one.
export function placeOfChore({ roomScope, roomKind, roomId }, home) {
  const places = placesOfHome(home)
  const find = (id) => places.find((place) => place.id === id)
  if (roomScope === 'room') {
    const room = home.rooms.find(({ id }) => id === roomId)
    return find(`room ${roomId}`) ?? find(`kind ${room?.kind}`) ?? null
  }
  if (roomScope === 'kind') {
    const room = home.rooms.find((one) => isRoomFor(roomKind, one))
    return find(`kind ${roomKind}`) ?? find(`kind ${room?.kind}`) ?? null
  }
  return find(roomScope) ?? null
}
