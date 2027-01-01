// What an option and a log are worth, and the answers of the API that show it. Who has how many
// points is in scoreboard.js.

const { CompletionRoom, Room, TaskOption } = require('../models')
const { logPoints } = require('../utils/logPoints')
const { floorInclude } = require('./rooms')

// The points of an option before the priority: its own, or those of its kind, or of
// the chore. option: with its parent, when it has one.
function optionPoints(task, option) {
  if (!option.followsPoints) {
    return option.points
  }
  return option.parent ? optionPoints(task, option.parent) : task.basePoints
}

// The columns for the points of an option. points: what an admin gave it, or null or
// undefined for "the same as its kind or the chore". followed: what those are worth now.
// The same number means the same too: it is what a person sees.
function pointsColumns(points, followed) {
  if (points === null || points === undefined || points === followed) {
    return { points: followed, followsPoints: true }
  }
  return { points, followsPoints: false }
}

// The option of a log, for a query that needs its points.
const optionWithKind = {
  model: TaskOption,
  as: 'option',
  include: [{ model: TaskOption, as: 'parent' }],
}

// The rooms of a log. separate: one more query for all logs of a page together, as a join would
// give each log once for each of its rooms.
const roomsOfLog = {
  model: CompletionRoom,
  as: 'places',
  separate: true,
  include: [{ model: Room, as: 'room', include: [floorInclude] }],
  order: [
    ['room', 'position', 'ASC'],
    ['roomId', 'ASC'],
  ],
}

// places: from roomsOfLog.
function toRoomsResponse(places) {
  return places.map(({ room }) => ({
    id: room.id,
    name: room.name,
    floorName: room.floor?.name ?? null,
  }))
}

// An option as the API sends it: points is the number it is worth now.
function toOptionResponse(task, option) {
  const { parent: _parent, ...fields } = option
  return { ...fields, points: optionPoints(task, option) }
}

// options: all of a chore, as plain objects. Gives each one the kind it is under.
function withParents(options) {
  const byId = new Map(options.map((option) => [option.id, option]))
  return options.map((option) => ({ ...option, parent: byId.get(option.parentId) }))
}

// A chore as the API sends it. task: read with its options.
function toTaskResponse(task) {
  const json = task.toJSON()
  const options = withParents(json.options).map((option) => toOptionResponse(json, option))
  return { ...json, options }
}

// What a log gives before the priority: for one room, or for the chore when it has no rooms.
// option: null on a chore without options, and for a log with no pick.
function basePointsOf(task, option, roomCount) {
  const basePoints = roomCount > 0 ? (task.roomPoints ?? task.basePoints) : task.basePoints
  return option ? optionPoints({ basePoints }, option) : basePoints
}

// The points of a log, always calculated and never stored.
function calculatePoints(task, option, quantity, roomCount) {
  return logPoints(basePointsOf(task, option, roomCount), task.priority, quantity, roomCount)
}

// A log as the API sends it, with its rooms and points. completion: read with its task,
// optionWithKind and roomsOfLog.
function withPoints(completion) {
  const { places, ...json } = completion.toJSON()
  json.rooms = toRoomsResponse(places)
  json.basePoints = basePointsOf(json.task, json.option, places.length)
  json.pointsEarned = calculatePoints(json.task, json.option, json.quantity, places.length)
  if (json.option) {
    json.option = toOptionResponse(json.task, json.option)
  }
  return json
}

module.exports = {
  optionPoints,
  pointsColumns,
  optionWithKind,
  roomsOfLog,
  toRoomsResponse,
  toOptionResponse,
  withParents,
  toTaskResponse,
  calculatePoints,
  withPoints,
}
