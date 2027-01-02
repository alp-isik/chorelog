// The chores that are picked together in edit mode: what goes to the API for each one, and the words about
// them.

import { pointsText, PRIORITY_MULTIPLIERS } from '../chores/chorePoints'
import { pointsFieldOf, usesOwnPoints } from '../chores/choreTotal'
import { NO_PLACE } from '../rooms/places'
import { choreValues } from './choreInput'

// "Dishes" or "3 chores"
export function namesOf(tasks) {
  return tasks.length === 1 ? tasks[0].name : `${tasks.length} chores`
}

export function archivedText(tasks) {
  const them = tasks.length === 1 ? 'it' : 'them'
  return `Archived ${namesOf(tasks)}. To find ${them} later, tap the pencil, then Archived.`
}

// The message after a change. sent: the chores that it was for. changed: the ones that were still there.
// text: what was done with those.
export function changedText(sent, changed, text) {
  const goneCount = sent.length - changed.length
  if (goneCount === 0) {
    return text
  }
  if (changed.length === 0) {
    return sent.length === 1 ? 'This chore is gone already.' : 'These chores are gone already.'
  }
  return `${text} ${goneCount} ${goneCount === 1 ? 'was' : 'were'} gone already.`
}

// place: the fields of a choice of "Where is it done?" (chorePlaces.js), with the id of its category. All
// of it goes along, also what the chore has already: another admin can have moved it since the list
// loaded. A chore that goes to a room keeps its category, and one in a home without rooms keeps its room for
// the day when the rooms come, as in the form of one chore.
export function moveEdit(task, place, home) {
  const { categoryId, roomScope, roomKind, roomId } = { ...NO_PLACE, ...place }
  const room = { roomScope, roomKind, roomId }
  const category = { categoryId: categoryId === '' ? null : Number(categoryId) }
  if (home.rooms.length === 0) {
    return { id: task.id, ...category }
  }
  if (roomScope === 'none') {
    return { id: task.id, ...category, ...room }
  }
  if (roomScope !== 'home') {
    return { id: task.id, ...room, roomPoints: null }
  }
  const roomPoints = task.roomScope === 'home' ? task.roomPoints : roomPointsOf(task)
  return { id: task.id, ...room, roomPoints }
}

// The points for one room that a chore has, or gets in the whole home.
function roomPointsOf(task) {
  return Number(choreValues(task).roomPoints)
}

const isOfOneRoom = (roomScope) => roomScope === 'kind' || roomScope === 'room'

// What a move does to the points, or null. A chore of the whole home has points for one room, and its
// logs in rooms count with them, also when it is of no room now. A move to one room drops them. In a
// home without rooms, a move changes only the category.
export function moveNote(tasks, { roomScope }, home) {
  if (home.rooms.length === 0) {
    return null
  }
  const isWholeHome = roomScope === 'home'
  const withOtherPoints = tasks.filter(
    (task) => canSetPoints(task) && roomPointsOf(task) !== task.basePoints,
  )
  const changesPastLogs = withOtherPoints.some((task) =>
    isWholeHome
      ? isOfOneRoom(task.roomScope)
      : isOfOneRoom(roomScope) && (task.roomPoints ?? null) !== null,
  )
  const changing = withOtherPoints.filter((task) => (task.roomScope === 'home') !== isWholeHome)
  if (changing.length === 0) {
    return changesPastLogs
      ? 'Past logs change: each room in them gives the points of the chore then.'
      : null
  }
  const pastLogs = changesPastLogs ? ' Past logs change too.' : ''
  // With the priority, as the row of the chore shows them.
  const worth = (task, points) => pointsText(points * PRIORITY_MULTIPLIERS[task.priority])
  const [first, ...others] = changing
  const who = tasks.length === 1 ? 'it' : others.length === 0 ? first.name : null
  if (isWholeHome) {
    const points = new Set(changing.map((task) => worth(task, roomPointsOf(task))))
    const what = points.size === 1 ? [...points][0] : 'its own points'
    return `The points change too: ${who ?? 'a chore that is new in the whole home'} gives ${what} for each room. You can change that with Points.${pastLogs}`
  }
  const gives = who
    ? `${who} gives ${worth(first, first.basePoints)} then, not ${worth(first, roomPointsOf(first))} for each room.`
    : 'a chore that leaves the whole home has other points than the ones for each room.'
  return `The points change too: ${gives}${pastLogs}`
}

// Only a chore with points of its own can get others. On a fixed list, each name has its own.
export function canSetPoints(task) {
  return usesOwnPoints(task, task.hasOptions)
}

// points: as text. For a chore of the whole home they are the ones of one room.
export function pointsEdit(task, points, home) {
  return { id: task.id, [pointsFieldOf(task, home)]: Number(points) }
}

// What the points do not change, or mean something else for: one line for the sheet, or null.
export function pointsNote(tasks, home) {
  const fixed = tasks.filter((task) => !canSetPoints(task))
  const open = tasks.filter(canSetPoints)
  if (open.length === 0) {
    return tasks.length === 1
      ? `Each name on the list of ${tasks[0].name} has its own points. Change them with the pencil.`
      : 'Each name on the lists of these chores has its own points. Change them with the pencil.'
  }
  const wholeHome = open.filter((task) => pointsFieldOf(task, home) === 'roomPoints')
  const hasOwnNames = open.some(({ options }) =>
    options.some(({ isActive, followsPoints }) => isActive !== false && !followsPoints),
  )
  const parts = [
    wholeHome.length > 0 &&
      `${wholeHome.length === open.length ? 'You get them' : `For ${namesOf(wholeHome)}, you get them`} for every room you do.`,
    hasOwnNames && 'A name on a list that has its own points keeps them.',
    fixed.length > 0 &&
      `${namesOf(fixed)} ${fixed.length === 1 ? 'stays as it is: each name on its list has' : 'stay as they are: each name on their lists has'} its own points.`,
  ]
  return parts.filter(Boolean).join(' ') || null
}

// The points before the priority, as each chore has its own.
export function pointsSavedText(tasks, points) {
  return `Set the points of ${namesOf(tasks)} to ${pointsText(Number(points))}.`
}
