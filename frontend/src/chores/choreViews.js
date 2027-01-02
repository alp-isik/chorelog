// What the row over the chores (PlacePicker) can show. A view is one id: 'all', 'stale', a floor
// (floorView), 'rest' for all that is on no floor, a room (roomView), 'home' for the chores of the whole
// home, or a category ('none' for Other). In edit mode also 'archived' and 'noPoints'.

import { choresByFloor, groupsOfHome } from '../rooms/choreGroups'
import { fullRoomName } from '../rooms/placeText'
import { floorView, isInPlace, pickedPlace, REST, roomView } from '../rooms/roomViews'

export const ALL = { id: 'all', name: 'All' }
const STALE = { id: 'stale', name: 'Not done in a while' }
const ARCHIVED = { id: 'archived', name: 'Archived' }
const NO_POINTS = { id: 'noPoints', name: 'No points' }

// The places that only edit mode has, at the end of the row.
export function editPlaces(showPoints) {
  return showPoints ? [ARCHIVED, NO_POINTS] : [ARCHIVED]
}

// In edit mode, a search looks only in the chores of one of these.
export function isFilter(view) {
  return [STALE, ARCHIVED, NO_POINTS].some(({ id }) => id === view)
}

// The places after All, in parts with a line between them: [{ id, name, places }]. First the rooms of
// each floor, then what belongs to no room. name: the word over the part, or null in a home with one
// floor. id: the view of the whole part, when it has a word. places: [{ id, name, fullName }]. fullName:
// for a screen reader, the room with its floor. more: editPlaces in edit mode.
export function placeParts(chores, home, more = []) {
  const { whole, others } = choresByFloor(chores, home)
  // One category, in a home without rooms, is the same as All.
  const headings = home.rooms.length === 0 && others.length === 1 ? [] : [...whole, ...others]
  const rest = [...headings.map(({ id, name }) => ({ id, name })), STALE, ...more]
  if (home.floors.length < 2) {
    const rooms = {
      id: 'rooms',
      name: null,
      places: home.rooms.map((room) => roomPlace(room, home)),
    }
    return [rooms, { id: REST, name: null, places: rest }].filter((part) => part.places.length > 0)
  }
  // Null: in one answer, a room can have no floor (floorsWithRooms in rooms/choreGroups.js).
  const roomsOn = (floorId) =>
    home.rooms
      .filter((room) => (room.floorId ?? null) === floorId)
      .map((room) => roomPlace(room, home))
  const floors = home.floors.map((floor) => ({
    id: floorView(floor),
    name: floor.name,
    places: roomsOn(floor.id),
  }))
  return [
    ...floors.filter(({ places }) => places.length > 0),
    { id: REST, name: 'Other', places: [...roomsOn(null), ...rest] },
  ]
}

function roomPlace(room, home) {
  return { id: roomView(room), name: room.name, fullName: fullRoomName(room, home) }
}

// The kept pick, or 'all' when it is gone, such as a room that was removed.
export function viewOf(kept, parts) {
  return partOfView(kept, parts) ? kept : ALL.id
}

// The part that a view is or stands in, or undefined for All and for one that is gone.
export function partOfView(view, parts) {
  return parts.find(
    ({ id, name, places }) =>
      (id === view && name !== null) || places.some((place) => place.id === view),
  )
}

// Is this view all of a part, with a word over the row?
export function isWholePart(view, parts) {
  return parts.some(({ id, name }) => id === view && name !== null)
}

// Is this chore in the list now? A new one that is not needs another view.
export function isInView(chore, view, home) {
  const place = pickedPlace(view, home)
  if (place) {
    return isInPlace(chore, place)
  }
  const { whole, floors, others } = choresByFloor([chore], home)
  const isOnFloor = floors
    .filter((floor) => floorView(floor) === view)
    .some(({ rooms }) => rooms.some(({ choreRows }) => choreRows.length > 0))
  // A chore of the whole home has only small rows on a floor: it shows under All.
  const isInRest = view === REST && whole.length + others.length > 0
  return isOnFloor || isInRest || groupsOfHome([chore], home).some(({ id }) => id === view)
}
