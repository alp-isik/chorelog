// Where a chore is done, for the admin: the choices of "Where is it done?" in the form of a chore.
// Which group a chore stands in: rooms/choreGroups.js.

import { isSameLabel } from '../chores/optionNames'
import { FIXED_GROUPS, inGroupOrder } from '../rooms/choreGroups'
import { NO_PLACE, placeOfChore, placeOfRoom, placesOfHome } from '../rooms/places'
import { inSentence, onlyRoomText } from '../rooms/placeText'
import { isRoomFor } from '../rooms/roomKinds'

// Without rooms, these are groups too.
const GROUPS_WITHOUT_ROOMS = ['Kitchen', 'Cleaning', 'Bathroom']

// What a new chore starts with, from the rooms that show on the page: one room is its kind, and that
// one alone is on offer too. More of them are the whole home. null: no rooms show.
export function placeOfRooms(rooms) {
  if (!rooms || rooms.length === 0) {
    return NO_PLACE
  }
  return rooms.length === 1
    ? { ...placeOfRoom(rooms[0]), offeredRoomId: rooms[0].id }
    : { ...NO_PLACE, roomScope: 'home' }
}

const groupChoice = (key, name, fields) => ({
  key,
  choice: name,
  fields: { categoryId: '', newGroup: null, ...fields },
})

// "Any bathroom" when the home has more than one, and "Only the upstairs bathroom" for one of them.
function choiceOfPlace({ name, place, oneOfKind }, home) {
  if (oneOfKind) {
    return onlyRoomText(oneOfKind, home)
  }
  const count = home.rooms.filter((room) => isRoomFor(place.roomKind, room)).length
  return place.roomScope === 'kind' && count > 1 ? `Any ${inSentence(name)}` : name
}

// { rooms, groups }: the choices of "Where is it done?", each { key, choice, fields }. categories:
// null when they are not here. Then the chore can only stay in its own, and no new one can be made.
export function whereChoices(values, categories, home) {
  const hasRooms = home.rooms.length > 0
  // In a home without rooms, the place that the chore has stays, for the day when the rooms come.
  const noPlace = hasRooms ? NO_PLACE : {}
  const fixedNames = hasRooms ? FIXED_GROUPS : [...GROUPS_WITHOUT_ROOMS, ...FIXED_GROUPS]

  // One bathroom of two is on offer only when the form is about that one: a home with 3 bathrooms and 4
  // bedrooms would else have 7 more choices.
  const places = placesOfHome(home).filter(
    ({ oneOfKind }) => !oneOfKind || oneOfKind.id === values.offeredRoomId,
  )
  const rooms = places.map((group) => ({
    key: group.id,
    choice: choiceOfPlace(group, home),
    // With no room left, the chore goes back to the group that it had.
    fields: { ...group.place, categoryId: values.oldCategoryId, newGroup: null },
  }))

  // "Kitchen" is a room here, so the group with that name is on offer only to a chore that is in it.
  const ownGroup = values.oldGroup ? [values.oldGroup] : []
  const shown = (categories ?? ownGroup).filter(
    ({ id, name }) =>
      String(id) === values.oldCategoryId || !places.some((place) => isSameLabel(place.name, name)),
  )
  const missing = categories
    ? fixedNames
        .filter((name) => !categories.some((category) => isSameLabel(name, category.name)))
        .map((name) => ({ name, isNew: true }))
    : []
  const groups = inGroupOrder([...shown, ...missing], fixedNames).map(({ id, name, isNew }) =>
    isNew
      ? groupChoice(`new ${name}`, name, { ...noPlace, newGroup: name })
      : groupChoice(`group ${id}`, name, { ...noPlace, categoryId: String(id) }),
  )
  return { rooms, groups: [...groups, groupChoice('other', 'Other', noPlace)] }
}

// The key of the choice that these values stand for.
export function choiceKey(values, home) {
  const place = placeOfChore(values, home)
  if (place) {
    return place.id
  }
  if (values.newGroup) {
    return `new ${values.newGroup}`
  }
  return values.categoryId === '' ? 'other' : `group ${values.categoryId}`
}

// The heading that a chore with these values stands under.
export function headingOf(values, categories, home) {
  const category = categories.find(({ id }) => String(id) === values.categoryId)
  return placeOfChore(values, home)?.name ?? values.newGroup ?? category?.name ?? 'Other'
}

// The heading after a change of these values, or null when it is the same as before.
export function newHeadingOf(before, values, categories, home) {
  const heading = headingOf(values, categories, home)
  return heading === headingOf(before, categories, home) ? null : heading
}
