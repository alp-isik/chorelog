// The ideas under the name of a new chore: chores that only some homes have. What most homes
// have is in the common chores (backend/data/choreLists.js), so it is not here.
//
// Points and priority have the scale of that list: 1 for a quick job, 6 for a big one. High must not
// be skipped, medium keeps the home running every week, low is now and then.

import { isSameLabel } from '../chores/optionNames'
import { whereChoices } from './chorePlaces'

const idea = (name, points, priority = 'low') => ({ name, points, priority })

const CLEAN_GRILL = idea('Clean the grill', 3)
const CLEAR_SNOW = idea('Clear the snow', 3, 'medium')
const WASH_FURNITURE = idea('Wash the outdoor furniture', 3)
const PUT_CLOTHES_AWAY = idea('Put the clothes away', 2, 'medium')
const EMPTY_FOOD_WASTE = idea('Empty the food waste', 1, 'medium')
const SET_TABLE = idea('Set the table', 1, 'medium')
const CLEAR_TABLE = idea('Clear the table', 1, 'medium')
const SORT_GAMES = idea('Sort the books and games', 2)
const BUY_GIFT = idea('Buy a gift', 3)
const PICK_UP_PARCEL = idea('Pick up a parcel', 4)

// For a room that the app does not know, such as "Music room". They fit any room.
const ANY_ROOM = [
  idea('Air the room', 1),
  idea('Empty the bin', 1),
  idea('Tidy the shelves', 2),
  idea('Dust the lamps', 1),
  idea('Wipe the door handles', 1),
]

// The most useful ones first. The keys of rooms are the kinds of the API, where there is one.
export const IDEAS = {
  other: [
    idea('Change a light bulb', 1),
    BUY_GIFT,
    PICK_UP_PARCEL,
    {
      ...idea('Gym time', 5),
      membersAddOptions: true,
      options: [
        { label: 'Push', points: 5 },
        { label: 'Pull', points: 5 },
        { label: 'Legs', points: 5 },
        { label: 'Cardio', points: 3 },
      ],
    },
    idea('Test the smoke alarm', 1, 'medium'),
  ],
  home: [
    idea('Air the rooms', 1),
    idea('Clean the mirrors', 2),
    idea('Dust the lamps', 2),
    idea('Wipe the door handles', 1),
    idea('Wash the curtains', 4),
    idea('Clean the radiators', 3),
  ],
  kitchen: [
    idea('Clean the stove', 3),
    idea('Throw out old food', 2),
    idea('Clean the microwave', 2),
    SET_TABLE,
    EMPTY_FOOD_WASTE,
    idea('Descale the kettle', 1),
    CLEAR_TABLE,
    idea('Pack the lunches', 2, 'medium'),
    idea('Clean the coffee machine', 2),
    idea('Wipe the cupboards', 3),
    idea('Clean the kitchen fan', 4),
  ],
  dining: [
    SET_TABLE,
    CLEAR_TABLE,
    idea('Wipe the table', 1, 'medium'),
    idea('Clean the dining chairs', 5),
    idea('Wash the tablecloth', 2),
  ],
  bathroom: [
    idea('Change the towels', 1, 'medium'),
    idea('Clean the drain', 3),
    idea('Clean the bathtub', 2, 'medium'),
    idea('Refill the toilet paper', 1),
    idea('Empty the bathroom bin', 1),
    idea('Scrub the tiles', 4),
  ],
  bedroom: [
    idea('Air the bed', 1),
    PUT_CLOTHES_AWAY,
    idea('Tidy the wardrobe', 3),
    idea('Vacuum under the bed', 2),
    idea('Turn the mattress', 2),
    idea('Wash the duvets', 3),
  ],
  'kids-room': [
    idea('Tidy the toys', 2, 'medium'),
    idea('Bath time', 2, 'medium'),
    idea('Bedtime', 2, 'medium'),
    idea('Homework', 2, 'medium'),
    idea('Pack the school bag', 1, 'medium'),
    idea('Air the bed', 1),
    idea('Sort the outgrown clothes', 3),
    PUT_CLOTHES_AWAY,
  ],
  playroom: [
    idea('Tidy the toys', 2, 'medium'),
    idea('Wash the toys', 2),
    SORT_GAMES,
    ...ANY_ROOM.slice(0, 2),
  ],
  laundry: [
    idea('Iron the clothes', 4),
    idea('Clean the washing machine', 2),
    idea('Sort the socks', 1),
    PUT_CLOTHES_AWAY,
    idea('Start the dryer', 1),
    idea('Mend the clothes', 3),
  ],
  hallway: [
    idea('Vacuum the stairs', 3),
    idea('Tidy the shoes', 1),
    idea('Get the mail', 1),
    idea('Hang up the coats', 1),
    idea('Shake out the doormat', 1),
    idea('Wipe the stair rails', 2),
  ],
  'living-room': [
    idea('Vacuum the sofa', 2),
    idea('Clean the coffee table', 1),
    idea('Fold the blankets', 1),
    idea('Clean the TV screen', 1),
    SORT_GAMES,
    idea('Wash the cushion covers', 2),
  ],
  office: [
    idea('Tidy the desk', 1),
    idea('Sort the papers', 3),
    idea('Clean the keyboard', 1),
    idea('Empty the paper bin', 1),
    idea('Back up the photos', 2),
  ],
  garden: [
    idea('Mow the lawn', 6),
    idea('Water the garden', 2),
    idea('Rake the leaves', 4),
    CLEAR_SNOW,
    CLEAN_GRILL,
    idea('Pull the weeds', 4),
    idea('Trim the hedge', 5),
    WASH_FURNITURE,
  ],
  balcony: [
    idea('Sweep outside', 2),
    idea('Water the flowers', 1),
    CLEAN_GRILL,
    WASH_FURNITURE,
    CLEAR_SNOW,
  ],
  garage: [
    idea('Wash the car', 7),
    idea('Vacuum the car', 3),
    idea('Sweep the garage', 3),
    idea('Tidy the garage', 4),
    idea('Pump up the bike tires', 1),
  ],
  storage: [
    idea('Tidy the storage', 4),
    idea('Sweep the floor', 2),
    idea('Give away old things', 3),
    idea('Swap the seasonal clothes', 4),
    idea('Clear the cobwebs', 2),
  ],
  trash: [
    idea('Sort the recycling', 2),
    idea('Return the bottles', 4),
    EMPTY_FOOD_WASTE,
    idea('Bring the bins back in', 1),
    idea('Wash the trash bin', 3),
    idea('Go to the recycling center', 4),
  ],
  pets: [
    idea('Go to the vet', 4, 'medium'),
    idea('Change the water', 1, 'high'),
    idea('Brush the pet', 3),
    idea('Play with the pet', 1),
    idea('Buy pet food', 2, 'medium'),
    idea('Trim the claws', 3),
    idea('Clean the cage', 3, 'medium'),
    idea('Clean the fish tank', 4),
  ],
  shopping: [
    BUY_GIFT,
    PICK_UP_PARCEL,
    idea('Put the groceries away', 1, 'medium'),
    idea('Write the shopping list', 1),
    idea('Go to the pharmacy', 2),
    idea('Send a parcel', 4),
  ],
  room: ANY_ROOM,
}

// Which list goes with the name of a room or a category, by a whole word in it, also with -s at the end.
// The first one that fits: "Garden shed" is a shed, and "Laundry room" is no "room".
const WORDS = [
  ['storage', ['storage', 'cellar', 'basement', 'shed', 'barn', 'attic', 'loft']],
  ['garage', ['garage', 'carport', 'car']],
  ['balcony', ['balcony', 'porch', 'terrace', 'patio', 'deck', 'veranda']],
  ['garden', ['garden', 'yard', 'backyard', 'outdoors', 'outside', 'lawn']],
  ['laundry', ['laundry', 'washing', 'clothes']],
  ['trash', ['trash', 'garbage', 'rubbish', 'recycling']],
  ['pets', ['pet', 'cat', 'dog']],
  ['shopping', ['shopping', 'errand', 'groceries']],
  ['dining', ['dining']],
  ['playroom', ['playroom', 'toy']],
  ['kids-room', ['nursery', 'kid', 'children', "kids'"]],
  ['kitchen', ['kitchen', 'cooking']],
  ['bathroom', ['bathroom', 'toilet', 'wc']],
  ['bedroom', ['bedroom', 'guest room']],
  ['hallway', ['hallway', 'hall', 'entrance', 'stair', 'stairs']],
  ['living-room', ['living room', 'lounge', 'tv room', 'family room']],
  ['office', ['office', 'study']],
  ['home', ['cleaning']],
].map(([key, words]) => ({ key, pattern: new RegExp(`\\b(${words.join('|')})s?(?!\\w)`, 'i') }))

// The lists of rooms: a home that has rooms, but not this one, has no such chore. The rest can stand
// under a category: a home may have a garden and not have it as a room.
const ONLY_IN_ROOMS = [
  'kitchen',
  'dining',
  'bathroom',
  'bedroom',
  'kids-room',
  'playroom',
  'hallway',
  'living-room',
  'office',
  'balcony',
  'storage',
]
const KEY_OF_KIND = { 'laundry-room': 'laundry', basement: 'storage' }
// How many of each other place show under Other.
const FROM_EACH_PLACE = 2

const keyOfName = (name) => WORDS.find(({ pattern }) => pattern.test(name))?.key

// The key in IDEAS for the place that a form has. A category that the app does not know is like Other.
export function ideasKey(
  { roomScope, roomKind, roomId, categoryId, newCategory },
  categories,
  home,
) {
  if (roomScope === 'home') {
    return 'home'
  }
  if (roomScope === 'kind') {
    return KEY_OF_KIND[roomKind] ?? roomKind
  }
  if (roomScope === 'room') {
    const room = home.rooms.find(({ id }) => id === roomId)
    const kind = room?.kind ?? null
    return KEY_OF_KIND[kind] ?? kind ?? keyOfName(room?.name ?? '') ?? 'room'
  }
  const category = (categories ?? []).find(({ id }) => String(id) === categoryId)
  return keyOfName(newCategory ?? category?.name ?? '') ?? 'other'
}

// The ideas for a place: [{ name, points, priority, options, membersAddOptions, place }]. place: what
// "Where is it done?" gets, or null when it stays. Under Other they are from the whole home, and each
// one knows its place. takenNames: the chores that the home has, also the archived ones.
export function ideasFor(values, categories, home, takenNames) {
  const isFree = ({ name }) => !takenNames.some((taken) => isSameLabel(taken, name))
  const key = ideasKey(values, categories, home)
  if (key !== 'other') {
    return IDEAS[key].filter(isFree).map((entry) => ({ ...entry, place: null }))
  }

  const { rooms, others } = whereChoices(values, categories, home)
  const placeOf = (otherKey) =>
    [...rooms, ...others].find(({ fields }) => ideasKey(fields, categories, home) === otherKey)
      ?.fields
  const placeOfOther = others.at(-1).fields
  const otherKeys = Object.keys(IDEAS).filter(
    (otherKey) =>
      otherKey !== 'other' &&
      otherKey !== 'room' &&
      (home.rooms.length === 0 || placeOf(otherKey) || !ONLY_IN_ROOMS.includes(otherKey)),
  )
  const ofOther = IDEAS.other.map((entry) => ({ ...entry, place: placeOfOther }))
  const ofPlaces = otherKeys.flatMap((otherKey) =>
    IDEAS[otherKey]
      .slice(0, FROM_EACH_PLACE)
      .map((entry) => ({ ...entry, place: placeOf(otherKey) ?? placeOfOther })),
  )
  const all = [...ofOther, ...ofPlaces].filter(isFree)
  return all.filter(({ name }, index) => all.findIndex((other) => other.name === name) === index)
}
