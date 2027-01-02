// What a chore gives with the points that are typed so far, in words, for the forms of a chore and of a
// name on its list: "Each log gives 3 × 2 = 6 pts."
// values: of the form (editmode/choreInput.js). options: the list to pick from, with points as text or a
// number, or null for no list. home: what useHome returns.

import { roomKindName } from '../rooms/kindName'
import { asksWhichRoom, roomsForChore } from '../rooms/roomsOfChore'
import { isJustCounted, pointsLabel, PRIORITY_MULTIPLIERS } from './chorePoints'
import { isValidPoints } from './optionNames'

// The chore's own points count: a chore without options, or one with
// options where members add options at these points.
export function usesOwnPoints(values, hasOptions) {
  if (!hasOptions || values.membersAddOptions) {
    return true
  }
  return false
}

// The points that the form asks for: the ones of one room for a chore of the whole home, else the
// ones of the chore. In a home without rooms, every chore gives its own.
export function pointsFieldOf(values, home) {
  return values.roomScope === 'home' && home.rooms.length > 0 ? 'roomPoints' : 'basePoints'
}

// "Each room gives 3 × 2 (priority) = 6 pts.", for one name on the list of a chore, with the points
// typed so far.
export function nameTotalText(chore, points, home) {
  const values = { priority: chore.priority, basePoints: points }
  return totalText(values, null, { unit: unitOf(chore, home), saysPriority: true })
}

// What one log gives, also in a home with rooms: "Each log gives 6 pts.", "1 pt for each room: 7 pts
// for the whole home." or "Each bathroom gives 2 pts."
export function totalWithRooms(values, options, home) {
  const unit = unitOf(values, home)
  if (pointsFieldOf(values, home) === 'basePoints') {
    return totalText(values, options, { unit })
  }
  const typed = { ...values, basePoints: values.roomPoints }
  const chore = choreOfValues(typed, options)
  if (!chore || isJustCounted(chore)) {
    return totalText(typed, options, { unit })
  }
  const multiplier = PRIORITY_MULTIPLIERS[values.priority]
  const sum = options || multiplier === 1 ? '' : `${Number(values.roomPoints)} × ${multiplier} = `
  return wholeHomeText(chore, sum, home)
}

// What the points are for: "room", "bathroom" when a log asks which one, else "log".
function unitOf(values, home) {
  if (pointsFieldOf(values, home) === 'roomPoints') {
    return 'room'
  }
  return asksWhichRoom(values, home) ? roomKindName(values.roomKind) : 'log'
}

// "1 pt for each room: 7 pts for the whole home."
function wholeHomeText(chore, sum, home) {
  const all = pointsLabel(chore, roomsForChore(chore, home).length)
  return `${sum}${pointsLabel(chore, 1)} for each room: ${all} for the whole home.`
}

// "Each log gives 3 × 2 = 6 pts." While the points are not typed, "Each log gives your points × 2.", so
// it is clear at once that both count. unit: "log", "room" or "bathroom". saysPriority: the form does
// not show the priority, so the text says what the second number is.
function totalText(values, options, { unit, saysPriority = false }) {
  const multiplier = PRIORITY_MULTIPLIERS[values.priority]
  const times = saysPriority ? `${multiplier} (priority)` : multiplier
  const chore = choreOfValues(values, options)
  if (!chore) {
    return `Each ${unit} gives your points × ${times}.`
  }
  if (isJustCounted(chore)) {
    return 'A log is just counted, for no points.'
  }
  const [first, ...others] = typedPoints(values, options).map(Number)
  const areSame = others.every((points) => points === first)
  const sum = areSame ? `${first} × ${times} = ` : ''
  return `Each ${unit} gives ${sum}${pointsLabel(chore)}.`
}

// The chore as the points formula wants it, or null while some points are not typed yet.
function choreOfValues(values, options) {
  const points = typedPoints(values, options)
  if (points.length === 0 || !points.every(isValidPoints)) {
    return null
  }
  return {
    ...values,
    basePoints: Number(values.basePoints),
    // The typed points count for the chore and for a room.
    roomPoints: null,
    hasOptions: options !== null,
    options: activeOf(options).map((option) => ({ points: Number(option.points), isActive: true })),
  }
}

// The points of each way to log the chore, as they are typed.
function typedPoints(values, options) {
  const points = activeOf(options).map((option) => option.points)
  return usesOwnPoints(values, options !== null) ? [...points, values.basePoints] : points
}

// A new name has no isActive yet.
function activeOf(options) {
  return (options ?? []).filter((option) => option.isActive !== false)
}
