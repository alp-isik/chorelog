// Under which heading a chore stands: in a search, and in the form of a chore ("Where is it done?"). In a
// home with rooms it is its place (places.js). A chore with no place there stands in its category, or
// under Other. All chores stand by floor and room instead: to log (choresByFloor) and in edit mode
// (editByFloor). A group is such a heading with its chores: a place, a category or Other.
// home: what useHome returns.

import { groupByCategory } from '../categories/groupByCategory'
import { isSameLabel } from '../chores/optionNames'
import { placeOfChore, placesOfHome } from './places'
import { fullRoomName } from './placeText'
import { asksWhichRoom, roomsForChore } from './roomsOfChore'
import { choresOfWholeHome } from './roomViews'

// The categories that every home can pick, in their order. One that is not there yet is made with the
// save of a chore (admin/findOrMakeCategory.js).
export const FIXED_CATEGORIES = ['Laundry', 'Trash', 'Pets', 'Shopping']

// The ones with these names first, in this order, then the ones that people made. "Other" is the last.
export function inCategoryOrder(categories, names = FIXED_CATEGORIES) {
  const rank = ({ id, name }) => {
    if (id === 'none' || isSameLabel(name, 'Other')) {
      return names.length + 1
    }
    const index = names.findIndex((fixed) => isSameLabel(fixed, name))
    return index === -1 ? names.length : index
  }
  return categories.toSorted((a, b) => rank(a) - rank(b))
}

// "Change the bed sheets: Upstairs bedroom" when another chore has the same name, for a list with no heading
// of the place. Else the name alone. chore: with sharesName and its place, as the API has it.
export function nameWithPlace(chore, home) {
  if (!chore.sharesName || !home.isKnown) {
    return chore.name
  }
  // The words of a log: one room has its floor.
  const rooms = chore.roomScope === 'home' ? [] : roomsForChore(chore, home)
  const place = rooms.length === 1 ? fullRoomName(rooms[0], home) : placeOfChore(chore, home)?.name
  return `${chore.name}: ${place ?? chore.category?.name ?? 'Other'}`
}

// { placed, others }: the places with the chores that stand there, without the empty ones, and the
// chores with no place.
function byPlace(tasks, home) {
  const placeIds = new Map(tasks.map((task) => [task.id, placeOfChore(task, home)?.id]))
  const placed = placesOfHome(home)
    .map((place) => ({ ...place, tasks: tasks.filter(({ id }) => placeIds.get(id) === place.id) }))
    .filter((place) => place.tasks.length > 0)
  return { placed, others: tasks.filter(({ id }) => !placeIds.get(id)) }
}

// All chores, each one once: [{ id, name, picture, tasks }]. A home without rooms has only its
// categories, as the API sorts them.
export function groupsOfHome(tasks, home) {
  if (home.rooms.length === 0) {
    return groupByCategory(tasks)
  }
  const { placed, others } = byPlace(tasks, home)
  return [...placed, ...inCategoryOrder(groupByCategory(others))]
}

// The list to log from, in a home with rooms: { whole, floors, others }.
// whole, others: the whole home, in a list of one or none, and the categories, as { id, name, picture, chores }.
// floors: [{ id, name, rooms }], each with every room, as { id, name, picture, chores, inEveryRoom }. name: null in
// a home with one floor. chores: [{ task, rooms }], the ones that belong to the room. rooms: where one
// tap logs, only for a chore that stands in two rooms, such as "Clean the toilet" under each bathroom.
// Else null. inEveryRoom: the ones of the whole home, for this room.
export function choresByFloor(tasks, home) {
  const groups = groupsOfHome(tasks, home).map(({ tasks: ownTasks, ...group }) => ({
    ...group,
    chores: ownTasks.map((task) => ({ task, rooms: null })),
  }))
  const placeIds = new Set(placesOfHome(home).map(({ id }) => id))
  return {
    whole: groups.filter(({ id }) => id === 'home'),
    floors: floorsWithRooms(home)
      .filter(({ rooms }) => rooms.length > 0)
      .map(({ id, name, rooms }) => ({
        id,
        name,
        rooms: rooms.map((room) => ({
          id: room.id,
          name: room.name,
          picture: room.picture,
          chores: choresOfRoom(tasks, room, home),
          inEveryRoom: choresOfWholeHome(tasks, [room]),
        })),
      })),
    others: groups.filter(({ id }) => !placeIds.has(id)),
  }
}

// In a home with floors, every saved room has a floor. But GET /rooms reads the floors and the rooms one
// after the other: a save between the two can take the floors away, and then that answer has rooms with
// no floor. Their chores still show, after the floors.
function floorsWithRooms(home) {
  if (home.floors.length < 2) {
    return [{ id: 'home', name: null, rooms: home.rooms }]
  }
  const roomsOn = (floorId) => home.rooms.filter((room) => (room.floorId ?? null) === floorId)
  return [
    ...home.floors.map(({ id, name }) => ({ id, name, rooms: roomsOn(id) })),
    { id: null, name: 'Other rooms', rooms: roomsOn(null) },
  ]
}

function choresOfRoom(tasks, room, home) {
  return tasks
    .filter(
      (task) => task.roomScope !== 'home' && roomsForChore(task, { rooms: [room] }).length > 0,
    )
    .map((task) => ({ task, rooms: asksWhichRoom(task, home) ? [room] : null }))
}

// The categories in edit mode, the empty ones too: there they can be edited, deleted or get their
// first chore. categories: null until they have loaded, and then only the ones
// that the chores use show.
export function withEmptyCategories(tasks, categories) {
  const withChores = groupByCategory(tasks)
  const known = categories ?? []
  return [
    ...known.map(
      (category) => withChores.find(({ id }) => id === category.id) ?? { ...category, tasks: [] },
    ),
    ...withChores.filter(({ id }) => !known.some((category) => category.id === id)),
  ]
}

// The list in edit mode, in a home with rooms: { whole, floors, others }, in the order of the list to
// log from. whole, others: as { id, name, picture, tasks }, and whole has its place too. floors: see
// choresByFloor.
export function editByFloor(tasks, categories, home) {
  const { placed, others } = byPlace(tasks, home)
  const [wholeHome] = placesOfHome(home)
  return {
    whole: placed.find(({ id }) => id === wholeHome.id) ?? { ...wholeHome, tasks: [] },
    floors: choresByFloor(tasks, home).floors,
    others: inCategoryOrder(withEmptyCategories(others, categories)),
  }
}
