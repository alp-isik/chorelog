// Where a chore is done, for the admin: the choices of "Where is it done?" in the form of a chore.
// Under which heading a chore stands: rooms/choreGroups.js.

import { isSameLabel } from '../chores/optionNames'
import { FIXED_CATEGORIES, inCategoryOrder } from '../rooms/choreGroups'
import { NO_PLACE, placeOfChore, placeOfRoom, placesOfHome } from '../rooms/places'
import { inSentence, onlyRoomText } from '../rooms/placeText'
import { isRoomFor } from '../rooms/roomKinds'

// Without rooms, these are categories too.
const CATEGORIES_WITHOUT_ROOMS = ['Kitchen', 'Cleaning', 'Bathroom']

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

const categoryChoice = (key, name, fields) => ({
  key,
  choice: name,
  fields: { categoryId: '', newCategory: null, ...fields },
})

// "Any bathroom" when the home has more than one, and "Only the upstairs bathroom" for one of them.
function choiceOfPlace({ name, place, oneOfKind }, home) {
  if (oneOfKind) {
    return onlyRoomText(oneOfKind, home)
  }
  const count = home.rooms.filter((room) => isRoomFor(place.roomKind, room)).length
  return place.roomScope === 'kind' && count > 1 ? `Any ${inSentence(name)}` : name
}

// { rooms, others }: the choices of "Where is it done?", the places and then the categories, each
// { key, choice, fields }. categories: null when they are not here. Then the chore can only stay in its
// own, and no new one can be made.
export function whereChoices(values, categories, home) {
  const hasRooms = home.rooms.length > 0
  // In a home without rooms, the place that the chore has stays, for the day when the rooms come.
  const noPlace = hasRooms ? NO_PLACE : {}
  const fixedNames = hasRooms
    ? FIXED_CATEGORIES
    : [...CATEGORIES_WITHOUT_ROOMS, ...FIXED_CATEGORIES]

  // One bathroom of two is on offer only when the form is about that one: a home with 3 bathrooms and 4
  // bedrooms would else have 7 more choices.
  const places = placesOfHome(home).filter(
    ({ oneOfKind }) => !oneOfKind || oneOfKind.id === values.offeredRoomId,
  )
  const rooms = places.map((one) => ({
    key: one.id,
    choice: choiceOfPlace(one, home),
    // With no room left, the chore goes back to the category that it had.
    fields: { ...one.place, categoryId: values.oldCategoryId, newCategory: null },
  }))

  // "Kitchen" is a room here, so the category with that name is on offer only to a chore that is
  // in it.
  const ownCategory = values.oldCategory ? [values.oldCategory] : []
  const shown = (categories ?? ownCategory).filter(
    ({ id, name }) =>
      String(id) === values.oldCategoryId || !places.some((place) => isSameLabel(place.name, name)),
  )
  const missing = categories
    ? fixedNames
        .filter((name) => !categories.some((category) => isSameLabel(name, category.name)))
        .map((name) => ({ name, isNew: true }))
    : []
  const others = inCategoryOrder([...shown, ...missing], fixedNames).map(({ id, name, isNew }) =>
    isNew
      ? categoryChoice(`new ${name}`, name, { ...noPlace, newCategory: name })
      : categoryChoice(`category ${id}`, name, { ...noPlace, categoryId: String(id) }),
  )
  return { rooms, others: [...others, categoryChoice('other', 'Other', noPlace)] }
}

// The key of the choice that these values stand for.
export function choiceKey(values, home) {
  const place = placeOfChore(values, home)
  if (place) {
    return place.id
  }
  if (values.newCategory) {
    return `new ${values.newCategory}`
  }
  return values.categoryId === '' ? 'other' : `category ${values.categoryId}`
}

// The heading that a chore with these values stands under.
export function headingOf(values, categories, home) {
  const category = categories.find(({ id }) => String(id) === values.categoryId)
  return placeOfChore(values, home)?.name ?? values.newCategory ?? category?.name ?? 'Other'
}

// The heading after a change of these values, or null when it is the same as before.
export function newHeadingOf(before, values, categories, home) {
  const heading = headingOf(values, categories, home)
  return heading === headingOf(before, categories, home) ? null : heading
}
