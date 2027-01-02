// The words for where a chore was done.

import { roomsOnFloor, sameRooms, wholeHome } from './roomsOfChore'
import { hasLeftOutName, hasNameOfApp, isRoomFor, ROOM_KINDS, withoutNumber } from './roomKinds'

// More names than this do not fit a line.
const MOST_NAMES = 3
// On the page of a chore, a log has the room for all of them.
export const ALL_NAMES = Infinity

export const WHOLE_HOME = 'Whole home'

const BELONGS_TO_SOMEONE = /['’]s /

// "Upstairs" in a sentence: "upstairs". A name with another capital stays, and "Nora's bathroom" too.
export function inSentence(name) {
  if (BELONGS_TO_SOMEONE.test(name)) {
    return name
  }
  const rest = name.slice(1)
  return rest === rest.toLowerCase() ? name.toLowerCase() : name
}

function isTwice(name, rooms) {
  return rooms.filter((room) => room.name === name).length > 1
}

// "Upstairs bathroom 2". A name that people made keeps its capital: "Upstairs Nora's den".
function withFloor(name, floorName) {
  return `${floorName} ${hasNameOfApp(name) ? inSentence(name) : name}`
}

// The name of a room, with its floor when the home has that name twice. room: { name, floorName }.
function nameInHome({ name, floorName }, home) {
  return floorName && isTwice(name, home.rooms) ? withFloor(name, floorName) : name
}

// A name of the app always has its floor, in a home with floors: "Upstairs bathroom". A name that
// people made says enough when it is there once: "Nora's office".
export function nameOnFloor({ name, floorName }, home) {
  const isOfApp = ROOM_KINDS.some((kind) => kind.name === withoutNumber(name))
  return floorName && isOfApp ? withFloor(name, floorName) : nameInHome({ name, floorName }, home)
}

// The room of the home in the shape of a log: with the name of its floor. One of a log has it already.
function withFloorName(room, home) {
  const floor = home.floors.find(({ id }) => id === room.floorId)
  const floorName = floor?.name ?? room.floorName ?? null
  return { ...room, floorName }
}

// For a room of the home, { id, name, floorId }: "Kitchen", and "Upstairs bathroom" only when the home has
// two with that name.
export function roomName(room, home) {
  return nameInHome(withFloorName(room, home), home)
}

// The same with the floor also when there is only one: "Downstairs kitchen", but "Nora's office".
export function fullRoomName(room, home) {
  return nameOnFloor(withFloorName(room, home), home)
}

function withThe(name) {
  return BELONGS_TO_SOMEONE.test(name) ? name : `the ${inSentence(name)}`
}

// "the balcony", also for a "Winter balcony", "the garden" or "Nora's shed": a room that the whole
// home leaves out.
export function leftOutName({ name, kind }) {
  const kindName = ROOM_KINDS.find((room) => room.kind === kind)?.name
  return withThe(hasLeftOutName(name) ? name : (kindName ?? name))
}

// One of two bathrooms, as a choice next to "Any bathroom": "Only the upstairs bathroom". A name that
// people made says enough without its floor: "Only the guest toilet", "Only Nora's bathroom".
export function onlyRoomText(room, home) {
  return `Only ${withThe(fullRoomName(room, home))}`
}

// "2 bathrooms", or for a name of their own "Spa (2 rooms)". Not "×2": that is the amount of a log.
function severalText(name, count) {
  const isKnown = ROOM_KINDS.some((kind) => kind.name === name)
  return isKnown ? `${count} ${inSentence(name).replace(/y$/, 'ie')}s` : `${name} (${count} rooms)`
}

// "Downstairs and upstairs"
function floorsText(rooms) {
  const [first, ...rest] = rooms.map((room) => room.floorName)
  const others = rest.map(inSentence)
  const last = others.pop()
  return `${[first, ...others].join(', ')} and ${last}`
}

// "Upstairs", "Kitchen, Hallway", "Downstairs kitchen", "Downstairs and upstairs bathroom",
// "Kitchen, Hallway and 2 more", or '' for no rooms. rooms: of a log, { id, name, floorName }.
function placeText(rooms, home, most = MOST_NAMES) {
  if (rooms.length === 1) {
    return nameOnFloor(rooms[0], home)
  }
  if (rooms.length > 1) {
    const floor = home.floors.find((one) => sameRooms(rooms, roomsOnFloor(one, home)))
    if (floor) {
      return floor.name
    }
    const [{ name }] = rooms
    if (rooms.every((room) => room.name === name && room.floorName)) {
      return withFloor(name, floorsText(rooms))
    }
  }

  // Two rooms of a log can have one name and no floors: the floors were put together since.
  const counts = new Map()
  for (const room of rooms) {
    const name = nameInHome(room, home)
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  const names = [...counts].map(([name, count]) => (count > 1 ? severalText(name, count) : name))
  if (names.length <= most) {
    return names.join(', ')
  }
  const [one, two] = counts.values()
  return `${names.slice(0, 2).join(', ')} and ${rooms.length - one - two} more`
}

// "Tidy the kitchen: Kitchen" says it twice. Not so for Vacuum, which can be done in more rooms, and for
// a chore with the name of another one.
function choreSaysRoom(chore, [room, ...others], home) {
  if (others.length > 0 || chore.sharesName) {
    return false
  }
  if (chore.roomScope === 'room') {
    return room.id === chore.roomId
  }
  const ofKind = home.rooms.filter((room) => isRoomFor(chore.roomKind, room))
  return chore.roomScope === 'kind' && ofKind.length === 1 && ofKind[0].id === room.id
}

// Where a log was done, or '' without rooms and when the name of the chore says it. log: with its
// rooms and isWholeHome. The API keeps that one with the log, as the rooms of the home can change
// after it. most: how many names, or ALL_NAMES.
export function placeOfLog({ rooms = [], isWholeHome }, chore, home, most) {
  if (rooms.length === 0 || choreSaysRoom(chore, rooms, home)) {
    return ''
  }
  return isWholeHome ? WHOLE_HOME : placeText(rooms, home, most)
}

// The words for these rooms of the home, as the message of a log has them. rooms: of the home, or of a log.
export function placeWords(rooms, home) {
  if (rooms.length > 1 && sameRooms(rooms, wholeHome(home))) {
    return WHOLE_HOME
  }
  return placeText(
    rooms.map((room) => withFloorName(room, home)),
    home,
  )
}

// The rooms of one kind, on their buttons. On more than one floor, each says its floor: "Upstairs" and
// "Downstairs" for two with one name, "Downstairs bathroom 2" when the names differ. On one floor,
// the names are enough.
export function roomLabel(room, rooms, home) {
  const isOnOneFloor = rooms.every(({ floorId }) => floorId === room.floorId)
  const isOneName = rooms.every(({ name }) => name === room.name)
  const { floorName } = withFloorName(room, home)
  if (!floorName || isOnOneFloor) {
    return room.name
  }
  return isOneName ? floorName : fullRoomName(room, home)
}
