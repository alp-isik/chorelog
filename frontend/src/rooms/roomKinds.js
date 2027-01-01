// The kinds of rooms that the app knows, in the order of their buttons. The keys are the ones of the
// API. A chore can belong to one kind, such as "Clean the toilet" to a bathroom.

// isUsual: picked at the start of a new home. canRepeat: many homes have two of it, so there is a
// button for another one.
export const ROOM_KINDS = [
  { kind: 'kitchen', name: 'Kitchen', isUsual: true },
  { kind: 'living-room', name: 'Living room', isUsual: true },
  { kind: 'bedroom', name: 'Bedroom', isUsual: true, canRepeat: true },
  { kind: 'bathroom', name: 'Bathroom', isUsual: true, canRepeat: true },
  { kind: 'hallway', name: 'Hallway', isUsual: true },
  { kind: 'office', name: 'Office' },
  { kind: 'kids-room', name: "Kids' room", canRepeat: true },
  { kind: 'laundry-room', name: 'Laundry room' },
  { kind: 'balcony', name: 'Balcony' },
  { kind: 'basement', name: 'Basement' },
]

// Other names that people give to a room of a kind. The API has the same ones.
export const OTHER_NAMES = {
  toilet: 'bathroom',
  wc: 'bathroom',
  nursery: 'kids-room',
  'kids room': 'kids-room',
  "kid's room": 'kids-room',
  "children's room": 'kids-room',
  'guest room': 'bedroom',
  study: 'office',
}

// "Bathroom 2" is the name that the app gives to a second one (addAnother in roomPlan.js).
export function withoutNumber(name) {
  return name.replace(/ \d+$/, '')
}

// Is this the last word, or the last words, of the name? "Front porch 2" ends with "porch". A phone
// types a curly apostrophe.
function endsWithWords(name, words) {
  const ownWords = withoutNumber(name.trim().toLowerCase().replaceAll('’', "'"))
  return ` ${ownWords}`.endsWith(` ${words}`)
}

const kindAtEnd = (name) => ROOM_KINDS.find((room) => endsWithWords(name, room.name.toLowerCase()))

// Does it end with a name of the app, such as "Guest bathroom"?
export function hasNameOfApp(name) {
  return Boolean(kindAtEnd(name))
}

// The kind of a room with a name of its own: "Guest bathroom" and "Guest toilet" are bathrooms, so
// the chores of a bathroom find them. null: no kind fits, like "Music room".
export function kindOfName(name) {
  const otherName = Object.keys(OTHER_NAMES).find((words) => endsWithWords(name, words))
  return kindAtEnd(name)?.kind ?? OTHER_NAMES[otherName] ?? null
}

// Is a chore for this kind of room done in this room? The bed of a child has sheets too, so a kids'
// room is also a bedroom. The API has the same rule.
export function isRoomFor(kind, room) {
  return room.kind === kind || (kind === 'bedroom' && room.kind === 'kids-room')
}

// Outside, or not lived in: "Whole home" leaves them out, as in the API (backend/data/roomKinds.js).
const NOT_LIVED_IN = ['balcony', 'basement']
// For a place with a name of its own, by the end of it: "Front porch".
const OUTSIDE_WORDS = [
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
]
const STORAGE_WORDS = ['storage', 'storage room', 'cellar']

export function isOutside(name) {
  return OUTSIDE_WORDS.some((word) => endsWithWords(name, word))
}

// Does the name say that nobody lives there?
export function hasLeftOutName(name) {
  return isOutside(name) || STORAGE_WORDS.some((words) => endsWithWords(name, words))
}

export function isInWholeHome({ name, kind }) {
  return !NOT_LIVED_IN.includes(kind) && !hasLeftOutName(name)
}
