// The kinds of room, with the word for each one in a text of the API.
const ROOM_KINDS = {
  kitchen: 'kitchen',
  'living-room': 'living room',
  bedroom: 'bedroom',
  bathroom: 'bathroom',
  hallway: 'hallway',
  office: 'office',
  'kids-room': "kids' room",
  'laundry-room': 'laundry room',
  balcony: 'balcony',
  basement: 'basement',
}

// Other names that people give to a room of a kind. The app has the same ones.
const OTHER_NAMES = {
  toilet: 'bathroom',
  wc: 'bathroom',
  nursery: 'kids-room',
  'kids room': 'kids-room',
  "kid's room": 'kids-room',
  "children's room": 'kids-room',
  'guest room': 'bedroom',
  study: 'office',
}

// Outside, or not lived in: "whole home" leaves them out. A place with a name of its own has no kind,
// so there the end of the name says it: "Front porch". The app has the same words
// (frontend/src/rooms/roomKinds.js).
const NOT_LIVED_IN = ['balcony', 'basement']
const NOT_LIVED_IN_WORDS = [
  'garden',
  'yard',
  'backyard',
  'porch',
  'terrace',
  'patio',
  'deck',
  'veranda',
  'garage',
  'shed',
  'barn',
  'greenhouse',
  'storage',
  'storage room',
  'cellar',
]

function isInWholeHome({ name, kind }) {
  // Without a number at the end: "Garage 2".
  const words = ` ${name.toLowerCase().replace(/ \d+$/, '')}`
  return (
    !NOT_LIVED_IN.includes(kind) && !NOT_LIVED_IN_WORDS.some((word) => words.endsWith(` ${word}`))
  )
}

// Is a chore for this kind of room done in this room? The bed of a child has sheets too, so a kids'
// room is also a bedroom. lastByRoom.js has the same rule in SQL.
function isRoomFor(kind, room) {
  return room.kind === kind || (kind === 'bedroom' && room.kind === 'kids-room')
}

// The kind that a category is named after, like "Kitchen" or "Nursery", or null.
function kindOfName(name) {
  const kind = Object.keys(ROOM_KINDS).find((key) => ROOM_KINDS[key] === name.toLowerCase())
  return kind ?? OTHER_NAMES[name.toLowerCase()] ?? null
}

// A name that people typed: "Garden", or "Nursery" for a kids' room.
function isOwnName({ name, kind }) {
  return kind === null || OTHER_NAMES[name.toLowerCase()] === kind
}

module.exports = { ROOM_KINDS, OTHER_NAMES, isInWholeHome, isOwnName, isRoomFor, kindOfName }
