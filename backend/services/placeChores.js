// Gives chores a place in the rooms after a save of them (saveRooms.js), so nobody has to go through
// the whole list: the common chores at the first save, and the chores of a category when a new room
// has its name.

const { STARTER_CHORES } = require('../data/choreLists')
const { isOwnName, kindOfName } = require('../data/roomKinds')
const { Category, Task } = require('../models')
const { isSameLabel } = require('../utils/optionLabels')
const { roomsOfChore } = require('./rooms')

// The common chores that have a place, each with the name of its category.
const CHORES_WITH_ROOMS = STARTER_CHORES.flatMap(({ category, chores }) =>
  chores.filter((chore) => chore.roomScope).map((chore) => ({ ...chore, category })),
)

// False for a chore with other points for a room: its next log would give those.
function keepsPoints({ roomPoints, basePoints }) {
  return roomPoints === null || roomPoints === basePoints
}

// The place of a chore from before the rooms, or null to leave it in its category.
// - A common chore that nobody renamed. Not one with a list, as its names can be the floors already.
//   One for a kind of room stays in a category that people made, such as "Clothes".
// - Every chore of a category that is named after a kind of room, when it keeps its points.
function placeOfOldChore(task) {
  if (task.roomScope !== 'none') {
    return null
  }
  const kind = task.category && kindOfName(task.category.name)
  const common = task.hasOptions
    ? undefined
    : CHORES_WITH_ROOMS.find((chore) => chore.name === task.name)
  const isInUsualCategory =
    !task.category || Boolean(kind) || isSameLabel(task.category.name, common?.category)
  if (common && (common.roomScope === 'home' || isInUsualCategory)) {
    const { roomScope, roomKind = null, roomPoints = null } = common
    return { roomScope, roomKind, roomPoints }
  }
  return kind && keepsPoints(task) ? { roomScope: 'kind', roomKind: kind } : null
}

// The rooms with a name of their own that no other room of the home has.
function findOwnRooms(rooms) {
  return rooms.filter(
    (room) =>
      isOwnName(room) && rooms.filter((other) => isSameLabel(other.name, room.name)).length === 1,
  )
}

// The own rooms that were not there under this name before the save: new, back again or renamed.
function findNewOwnRooms(rooms, roomsBefore) {
  const before = findOwnRooms(roomsBefore)
  return findOwnRooms(rooms).filter(
    ({ id, name }) => !before.some((old) => old.id === id && isSameLabel(old.name, name)),
  )
}

// The new room that has the name of the category where this chore stands, or null. Else the name
// would be there twice. rooms: all of the home.
function placeInNewRoom(task, newRooms, rooms) {
  const room = newRooms.find(({ name }) => isSameLabel(name, task.category?.name))
  const standsInCategory = roomsOfChore(task, rooms).length === 0
  return room && standsInCategory && keepsPoints(task)
    ? { roomScope: 'room', roomKind: null, roomId: room.id }
    : null
}

// Also the archived ones: one that is brought back must not stand in its old category.
// newPlaceOf(task): its new place, or null to leave it.
async function moveChores(groupId, newPlaceOf, transaction) {
  const tasks = await Task.findAll({
    where: { groupId },
    include: [{ model: Category, as: 'category' }],
    transaction,
  })
  for (const task of tasks) {
    const place = newPlaceOf(task)
    if (place) {
      // silent: the list of archived chores is in the order of updatedAt.
      await task.update(place, { transaction, silent: true })
    }
  }
}

// rooms: the ones after the save. roomsBefore: the ones that the home had before it. isFirstSave: the
// home never had a room before.
async function placeChores(groupId, { rooms, roomsBefore, isFirstSave }, transaction) {
  if (isFirstSave && rooms.length > 0) {
    await moveChores(groupId, placeOfOldChore, transaction)
  }
  const newRooms = findNewOwnRooms(rooms, roomsBefore)
  if (newRooms.length > 0) {
    await moveChores(groupId, (task) => placeInNewRoom(task, newRooms, rooms), transaction)
  }
}

module.exports = { placeChores }
