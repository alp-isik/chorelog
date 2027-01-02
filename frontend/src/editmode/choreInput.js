// The values of the admin forms: what a form starts with, its checks, and what goes to the API.
// The checks run in the browser, so the answer comes at once. The API checks every value again.

import { changedFields } from '../api/changedFields'
import { usesOwnPoints } from '../chores/choreTotal'
import { checkLabelIsFree, checkOption, pointsProblem } from '../chores/optionNames'

export const POINTS_HELP =
  'More work, more points: 1 for a quick job, 6 for a big one, 0 to only count it.'
export const QUICK_JOB_POINTS = '1'
export const ROOM_POINTS_HELP = 'You get these points for every room you do. 0 to only count it.'

// The form values of a chore when it is opened for editing.
export function choreValues(chore) {
  const categoryId = chore.category ? String(chore.category.id) : ''
  return {
    name: chore.name,
    categoryId,
    // The one that it goes back to when a room is picked again.
    oldCategoryId: categoryId,
    // The category itself, or null: it is on offer also while the list of them is not here.
    oldCategory: chore.category ?? null,
    // The name of a category that the save must make first (findOrMakeCategory.js).
    newCategory: null,
    priority: chore.priority,
    requiresNote: chore.requiresNote,
    membersAddOptions: chore.membersAddOptions,
    basePoints: String(chore.basePoints),
    roomScope: chore.roomScope ?? 'none',
    roomKind: chore.roomKind ?? null,
    roomId: chore.roomId ?? null,
    // The one room of its kind that "Where is it done?" offers next to all of them.
    offeredRoomId: chore.roomId ?? null,
    // What the field starts with when the chore becomes one of the whole home: its own points in
    // each room would be far more than it gave before.
    roomPoints: String(chore.roomPoints ?? Math.min(chore.basePoints, 1)),
  }
}

export const emptyChoreValues = {
  name: '',
  categoryId: '',
  oldCategoryId: '',
  oldCategory: null,
  newCategory: null,
  priority: 'low',
  requiresNote: false,
  membersAddOptions: false,
  basePoints: '',
  roomScope: 'none',
  roomKind: null,
  roomId: null,
  offeredRoomId: null,
  roomPoints: '1',
}

let nextOptionKey = 1

// An empty row in the list of a new chore. key: for React, and for an error about this row.
export function newOptionRow() {
  return { key: nextOptionKey++, label: '', points: '' }
}

// The rows with something in them. A row without points gets the chore's.
export function filledRows(options, basePoints) {
  return options
    .filter((option) => option.label.trim() !== '' || option.points !== '')
    .map((option) => ({ ...option, points: option.points === '' ? basePoints : option.points }))
}

// The first problem as { text, field }, or null. field is 'name' or
// the points field: the form field the problem is about. Every form keeps its
// error in this shape, with no field for an error that is about no one
// field, like one from the API. pointsField: see pointsFieldOf, or null: the form has none.
export function checkChore(values, pointsField) {
  if (!values.name.trim()) {
    return { field: 'name', text: 'Give the chore a name.' }
  }
  const text = pointsField && pointsProblem(values[pointsField])
  return text ? { field: pointsField, text } : null
}

// For a picked room that is gone (useChoreSave.js).
export const PICK_PLACE = { field: 'place', text: 'Pick where it is done.' }
export const PICK_PLACE_OF_MANY = { field: 'place', text: 'Pick where they are done.' }

// The first problem in the list of a new chore, or null. optionKey says which row it is about.
// options: all rows, also the empty ones. Only a list that everyone can add to may start empty.
export function checkOptions(options, values) {
  const rows = filledRows(options, values.basePoints)
  if (rows.length === 0 && !values.membersAddOptions) {
    return emptyListProblem(options)
  }
  for (const [index, row] of rows.entries()) {
    const earlierRows = rows.slice(0, index)
    const problem = checkOption(row.label, row.points) ?? checkLabelIsFree(row.label, earlierRows)
    if (problem) {
      return { ...problem, optionKey: row.key }
    }
  }
  return null
}

// It shows at the first row, or under the form when every row was removed.
function emptyListProblem(options) {
  const text = 'Put at least one name on the list.'
  if (options.length === 0) {
    return { text }
  }
  return { field: 'label', text, optionKey: options[0].key }
}

// The fields both create and edit send. "Other" is null: the API refuses an
// empty text. The chore's own points go along only where they
// count (usesOwnPoints), and not where the form asks for the ones of a room (pointsField).
export function choreBody(values, hasOptions, pointsField) {
  const body = {
    name: values.name.trim(),
    categoryId: values.categoryId === '' ? null : Number(values.categoryId),
    priority: values.priority,
    requiresNote: values.requiresNote,
  }
  if (hasOptions) {
    body.membersAddOptions = values.membersAddOptions
  }
  if (pointsField === 'basePoints' && usesOwnPoints(values, hasOptions)) {
    body.basePoints = Number(values.basePoints)
  }
  return body
}

// Where the chore is done. A chore with no room sends nothing about it when it is new.
export function roomsBody({ roomScope, roomKind, roomId, roomPoints }) {
  if (roomScope === 'none') {
    return {}
  }
  if (roomScope === 'room') {
    return { roomScope, roomId, roomPoints: null }
  }
  return { roomScope, roomKind, roomPoints: roomScope === 'home' ? Number(roomPoints) : null }
}

// An edit can take the room of a chore away. The points for one room stay then: past logs in rooms
// still count with them.
export function editBody(values, hasOptions, pointsField) {
  const noRoom = { roomScope: 'none', roomKind: null, roomId: null }
  return { ...choreBody(values, hasOptions, pointsField), ...noRoom, ...roomsBody(values) }
}

// What an edit sends. A new place goes along as a whole, also a new category: another admin can have
// moved the chore since the form opened, and a room or a category alone does not fit the place that it
// has now.
export function changedChoreFields(before, body) {
  const changed = changedFields(before, body)
  const placeFields = ['categoryId', 'roomScope', 'roomKind', 'roomId']
  const isMoved = placeFields.some((name) => name in changed)
  if (!isMoved) {
    return changed
  }
  const { roomScope, roomKind, roomId, roomPoints } = body
  return { ...changed, roomScope, roomKind, roomId, roomPoints }
}
