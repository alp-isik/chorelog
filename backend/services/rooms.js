// The floors and rooms of a home: reading them, and saving the whole set at once.

const { Transaction } = require('sequelize')
const { STARTER_CHORES } = require('../data/choreLists')
const { isInWholeHome, isOwnName, isRoomFor, kindOfName } = require('../data/roomKinds')
const { sequelize, Category, CompletionRoom, Floor, Room, Task } = require('../models')
const AppError = require('../utils/AppError')
const { isSameLabel } = require('../utils/optionLabels')
const { toWholeNumber } = require('../utils/wholeNumber')
const { lockAsAdmin } = require('./groupLocks')

const MAX_FLOORS = 5
const MAX_ROOMS = 40
// The common chores that have a place, each with the name of its category.
const CHORES_WITH_ROOMS = STARTER_CHORES.flatMap(({ category, chores }) =>
  chores.filter((chore) => chore.roomScope).map((chore) => ({ ...chore, category })),
)

// The floor of a room, for a query that reads it. A hidden floor is left out: its room has none then.
const floorInclude = {
  model: Floor,
  as: 'floor',
  attributes: ['id', 'name'],
  where: { isActive: true },
  required: false,
}

// True when these are all rooms of the whole home and no other. rooms: those of the home. One room is
// just that room.
function isWholeHome(roomIds, rooms) {
  const wholeHome = rooms.filter(isInWholeHome)
  return (
    roomIds.length > 1 &&
    roomIds.length === wholeHome.length &&
    wholeHome.every((room) => roomIds.includes(room.id))
  )
}

// The rooms out of these where a chore is done. None: it stands in its category. "home" is all of
// them, also those outside of the whole home, as a person can pick them.
function roomsOfChore({ roomScope, roomKind, roomId }, rooms) {
  if (roomScope === 'kind') {
    return rooms.filter((room) => isRoomFor(roomKind, room))
  }
  if (roomScope === 'room') {
    return rooms.filter((room) => room.id === roomId)
  }
  return roomScope === 'home' ? rooms : []
}

// The rooms that are not removed, in order.
async function findActiveRooms(groupId) {
  return Room.findAll({ where: { groupId, isActive: true }, order: [['position', 'ASC']] })
}

async function listRooms(groupId) {
  const [floors, rooms] = await Promise.all([
    Floor.findAll({ where: { groupId, isActive: true }, order: [['position', 'ASC']] }),
    findActiveRooms(groupId),
  ])
  return {
    floors: floors.map(({ id, name }) => ({ id, name })),
    rooms: rooms.map((room) => ({
      id: room.id,
      name: room.name,
      kind: room.kind,
      picture: room.picture,
      floorId: room.floorId,
      inWholeHome: isInWholeHome(room),
    })),
  }
}

function checkList(list, label) {
  const isList =
    Array.isArray(list) && list.every((item) => typeof item === 'object' && item !== null)
  if (!isList) {
    throw new AppError(400, `${label} must be a list.`)
  }
}

// It compares each name with all before it, so check the length of the list first. The model checks the
// names themselves.
function checkNamesDiffer(list) {
  for (const [index, { name }] of list.entries()) {
    if (list.slice(0, index).some((other) => isSameLabel(other.name, name))) {
      throw new AppError(400, `"${name.trim()}" is there twice. Give one another name.`)
    }
  }
}

function outdated() {
  return new AppError(409, 'Someone just changed the rooms. Check them and save again.')
}

function isSent(id) {
  return id !== undefined && id !== null
}

// The ids that were sent, as numbers. A new room or floor has none.
function sentIdsOf(list) {
  const ids = list.filter(({ id }) => isSent(id)).map(({ id }) => toWholeNumber(id))
  if (new Set(ids).size < ids.length) {
    throw new AppError(400, 'The same id is there twice.')
  }
  return ids
}

// What was sent, as floors: [{ id, name, rooms }]. A home with one floor has one without a name.
function toFloors({ floors, rooms }) {
  if ((floors === undefined) === (rooms === undefined)) {
    throw new AppError(400, 'Send floors or rooms.')
  }
  if (floors === undefined) {
    return [{ rooms }]
  }
  checkList(floors, 'floors')
  if (floors.length > 1) {
    return floors
  }
  return [{ rooms: floors.length === 1 ? floors[0].rooms : [] }]
}

function readFloors(input) {
  const sent = toFloors(input)

  if (sent.length > MAX_FLOORS) {
    throw new AppError(400, `A home can have at most ${MAX_FLOORS} floors.`)
  }
  for (const floor of sent) {
    checkList(floor.rooms, 'rooms')
  }
  if (sent.flatMap((floor) => floor.rooms).length > MAX_ROOMS) {
    throw new AppError(400, `A home can have at most ${MAX_ROOMS} rooms.`)
  }
  checkNamesDiffer(sent)
  for (const floor of sent) {
    checkNamesDiffer(floor.rooms)
  }
  return sent
}

// Finds the row of what was sent: by its id, or without one by its name among the rows that no id
// asks for. So a second try finds what the first one made, and a removed room or floor comes back.
// Returns undefined for a new one.
function findRow(rows, { id, name }, sentIds) {
  if (!isSent(id)) {
    return rows.find((row) => !sentIds.includes(row.id) && isSameLabel(row.name, name))
  }
  const row = rows.find((other) => other.id === toWholeNumber(id))
  if (!row) {
    throw outdated()
  }
  return row
}

// before: the answer of listRooms that the person changed, or undefined for no check.
function checkBefore(before) {
  if (before === undefined) {
    return
  }
  if (typeof before !== 'object' || before === null) {
    throw new AppError(400, 'before must be the rooms from before the change.')
  }
  checkList(before.floors, 'before.floors')
  checkList(before.rooms, 'before.rooms')
}

// Refuses a save that would undo what someone else did since "before" was loaded. A row can differ
// from it when it is already as this save wants it: a second try after a lost answer.
function refuseOutdated(before, now, wanted, stateOf) {
  const byId = (list) => new Map(list.map((row) => [row.id, stateOf(row)]))
  const [wasThere, isThere, comes] = [before, now, wanted].map(byId)
  for (const id of new Set([...wasThere.keys(), ...isThere.keys()])) {
    const state = isThere.get(id)
    if (state !== wasThere.get(id) && state !== comes.get(id)) {
      throw outdated()
    }
  }
}

const floorState = ({ name }) => name
const roomState = ({ name, kind, floorId, picture }) =>
  JSON.stringify([name, kind ?? null, floorId ?? null, picture ?? null])

// Returns the rows of the floors, in order. [null] for a home with one floor.
async function saveFloors(groupId, sent, oldFloors, transaction) {
  if (sent.length === 1) {
    return [null]
  }
  const sentIds = sentIdsOf(sent)
  const rows = []
  for (const [position, floor] of sent.entries()) {
    const row = findRow(oldFloors, floor, sentIds) ?? Floor.build({ groupId })
    // Null, not undefined: the model must refuse a missing name.
    row.set({ name: floor.name ?? null, position, isActive: true })
    rows.push(await row.save({ transaction }))
  }
  return rows
}

// Returns the rows of the rooms that the home has now. A room without an id is looked for on its own
// floor. A home with one floor has no floors, so there it is looked for in the whole home.
async function saveRoomsOf(groupId, sent, floors, oldRooms, transaction) {
  const sentIds = sentIdsOf(sent.flatMap((floor) => floor.rooms))
  const saved = []
  for (const [index, { rooms }] of sent.entries()) {
    const floorId = floors[index]?.id ?? null
    const onThisFloor =
      floorId === null ? oldRooms : oldRooms.filter((room) => room.floorId === floorId)
    for (const room of rooms) {
      const old = findRow(isSent(room.id) ? oldRooms : onThisFloor, room, sentIds)
      const row = old ?? Room.build({ groupId })
      row.set({
        name: room.name ?? null,
        kind: room.kind ?? null,
        floorId,
        position: saved.length,
        isActive: true,
        // Not sent: it keeps the one it has.
        ...(room.picture !== undefined && { picture: room.picture }),
      })
      saved.push(await row.save({ transaction }))
    }
  }
  return saved
}

// A room that was logged stays for its logs, and one with a picked picture to come back with it. Nobody
// can pick them any more. With isHomeEmpty, one room stays that way in any case: its row says that the
// first save is over (placeOfOldChore).
async function removeRooms(rooms, isHomeEmpty, transaction) {
  const logged = await CompletionRoom.findAll({
    attributes: ['roomId'],
    where: { roomId: rooms.map((room) => room.id) },
    group: ['roomId'],
    transaction,
  })
  const withPicture = rooms.filter(({ picture }) => picture !== null)
  const stayIds = [...logged.map(({ roomId }) => roomId), ...withPicture.map(({ id }) => id)]
  if (isHomeEmpty && stayIds.length === 0 && rooms.length > 0) {
    stayIds.push(rooms[0].id)
  }
  for (const room of rooms) {
    if (stayIds.includes(room.id)) {
      await room.update({ isActive: false }, { transaction })
    } else {
      await room.destroy({ transaction })
    }
  }
}

// A floor stays for a removed room on it, to come back with it. Call it after removeRooms.
async function removeFloors(floors, transaction) {
  for (const floor of floors) {
    const roomsLeft = await Room.count({ where: { floorId: floor.id }, transaction })
    if (roomsLeft > 0) {
      await floor.update({ isActive: false }, { transaction })
    } else {
      await floor.destroy({ transaction })
    }
  }
}

// False for a chore with other points for a room: its next log would give those.
function keepsPoints({ roomPoints, basePoints }) {
  return roomPoints === null || roomPoints === basePoints
}

// The place of a chore from before the rooms, or null to leave it in its category.
// - A common chore that nobody renamed. Not one with a list, as its names can be the floors already.
//   One for a kind of room stays in a group that people made, such as "Clothes".
// - Every chore of a category that is named after a kind of room, when it keeps its points.
function placeOfOldChore(task) {
  if (task.roomScope !== 'none') {
    return null
  }
  const kind = task.category && kindOfName(task.category.name)
  const common = task.hasOptions
    ? undefined
    : CHORES_WITH_ROOMS.find((chore) => chore.name === task.name)
  const isInItsGroup =
    !task.category || Boolean(kind) || isSameLabel(task.category.name, common?.category)
  if (common && (common.roomScope === 'home' || isInItsGroup)) {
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
// placeOf(task): its new place, or null to leave it.
async function placeChores(groupId, placeOf, transaction) {
  const tasks = await Task.findAll({
    where: { groupId },
    include: [{ model: Category, as: 'category' }],
    transaction,
  })
  for (const task of tasks) {
    const place = placeOf(task)
    if (place) {
      // silent: the list of archived chores is in the order of updatedAt.
      await task.update(place, { transaction, silent: true })
    }
  }
}

// Saves the whole set: what is not sent goes. With input.before, a change of someone else is not
// lost (refuseOutdated). Answers as listRooms.
async function saveRooms(currentUser, input) {
  const sent = readFloors(input)
  const { before } = input
  checkBefore(before)
  const { groupId } = currentUser

  // READ COMMITTED: the read of the logs in removeRooms sees a log that was saved while this waited
  // for its rooms, and the lock on the rooms does not reach into those of other households.
  const { READ_COMMITTED } = Transaction.ISOLATION_LEVELS
  await sequelize.transaction({ isolationLevel: READ_COMMITTED }, async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    // The chores first: this save can change their place, and a log locks its chore before its rooms.
    await Task.findAll({ where: { groupId }, lock: true, transaction })
    // The ones that are not removed first, for findRow.
    const order = [
      ['isActive', 'DESC'],
      ['id', 'ASC'],
    ]
    const oldRooms = await Room.findAll({ where: { groupId }, order, lock: true, transaction })
    const oldFloors = await Floor.findAll({ where: { groupId }, order, transaction })

    // Copies, as the save changes the rows.
    const floorsNow = oldFloors.filter((floor) => floor.isActive).map((floor) => floor.toJSON())
    const roomsNow = oldRooms.filter((room) => room.isActive).map((room) => room.toJSON())

    const floors = await saveFloors(groupId, sent, oldFloors, transaction)
    const rooms = await saveRoomsOf(groupId, sent, floors, oldRooms, transaction)
    if (before) {
      refuseOutdated(before.floors, floorsNow, floors.filter(Boolean), floorState)
      refuseOutdated(before.rooms, roomsNow, rooms, roomState)
    }

    await removeRooms(
      oldRooms.filter((room) => !rooms.includes(room)),
      rooms.length === 0,
      transaction,
    )
    await removeFloors(
      oldFloors.filter((floor) => !floors.includes(floor)),
      transaction,
    )
    const isFirstSave = oldRooms.length === 0
    if (isFirstSave && rooms.length > 0) {
      await placeChores(groupId, placeOfOldChore, transaction)
    }
    const newRooms = findNewOwnRooms(rooms, roomsNow)
    if (newRooms.length > 0) {
      await placeChores(groupId, (task) => placeInNewRoom(task, newRooms, rooms), transaction)
    }
  })
  return listRooms(groupId)
}

module.exports = {
  floorInclude,
  isWholeHome,
  roomsOfChore,
  findActiveRooms,
  listRooms,
  saveRooms,
}
