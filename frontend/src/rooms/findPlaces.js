// The search on Chores and the rooms: which rooms it finds, and which chores by their
// place. home: what useHome returns.

import { isSameLabel } from '../chores/optionNames'
import { matchesWords, searchItems, textOfChore } from '../chores/search'
import { placeOfChore } from './places'
import { fullRoomName } from './placeText'
import { ROOM_KINDS } from './roomKinds'
import { roomView } from './roomViews'

// The app never says "floor" in a home with one.
const floorsOf = (home) => (home.floors.length > 1 ? home.floors : [])

// "Bathroom" for a guest toilet, or '' when the app does not know the kind.
const kindNameOf = (room) => ROOM_KINDS.find(({ kind }) => kind === room?.kind)?.name ?? ''

// The rooms: [{ id, name }]. id: the pick that shows it (roomViews.js). "bathroom", "upstairs bathroom"
// and "guest toilet" find a room, and "upstairs" finds all rooms there, each with its floor.
export function findPlaces(search, home) {
  if (search.trim() === '') {
    return []
  }
  const floorOf = (room) => floorsOf(home).find(({ id }) => id === room.floorId)?.name ?? ''
  return home.rooms
    .filter((room) =>
      matchesWords(
        [room.name, kindNameOf(room), fullRoomName(room, home), floorOf(room)].join('\n'),
        search,
      ),
    )
    .map((room) => ({ id: roomView(room), name: fullRoomName(room, home) }))
}

// Is this the whole name of a room or a floor? Then nobody means a new chore with it.
export function isPlaceName(text, home) {
  const names = [
    ...floorsOf(home).map(({ name }) => name),
    ...home.rooms.flatMap((room) => [room.name, fullRoomName(room, home)]),
  ]
  return names.some((name) => isSameLabel(name, text))
}

// { found, close }, see searchItems. By the name of its place too: "bathroom" finds all chores that stand
// under Bathroom, and the ones of the guest toilet.
export function findChores(chores, search, home) {
  return searchItems(chores, (chore) => textWithPlace(chore, home), search)
}

function textWithPlace(chore, home) {
  const place = placeOfChore(chore, home)
  const names = place ? [place.name, kindNameOf(place.oneOfKind)] : []
  return [textOfChore(chore), ...names].join('\n')
}
