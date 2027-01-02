// Saves the floors and rooms of a home, the whole set at once: what is new comes, what is not sent goes.
// After it, the chores that belong in a room get their place there (placeChores.js).

const { Transaction } = require('sequelize')
const { sequelize, Chore, Floor, LogRoom, Room } = require('../models')
const AppError = require('../utils/AppError')
const { isSameLabel } = require('../utils/optionLabels')
const { toWholeNumber } = require('../utils/wholeNumber')
const { lockAsAdmin } = require('./householdLocks')
const { placeChores } = require('./placeChores')
const { listRooms } = require('./rooms')

const MAX_FLOORS = 5
const MAX_ROOMS = 40

function checkList(list, label) {
  const isList =
    Array.isArray(list) && list.every((item) => typeof item === 'object' && item !== null)
  if (!isList) {
    throw new AppError(400, `${label} must be a list.`)
  }
}

// It compares each name with all before it, so check the length of the list first. The model checks
// the names themselves.
function checkNamesDiffer(list) {
  for (const [index, { name }] of list.entries()) {
    if (list.slice(0, index).some((other) => isSameLabel(other.name, name))) {
      throw new AppError(400, `"${name.trim()}" is there twice. Give one another name.`)
    }
  }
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

// Returns the rows of the floors, in order. [null] for a home with one floor.
async function saveFloors(householdId, sent, oldFloors, transaction) {
  if (sent.length === 1) {
    return [null]
  }
  const sentIds = sentIdsOf(sent)
  const rows = []
  for (const [position, floor] of sent.entries()) {
    const row = findRow(oldFloors, floor, sentIds) ?? Floor.build({ householdId })
    // Null, not undefined: the model must refuse a missing name.
    row.set({ name: floor.name ?? null, position, isActive: true })
    rows.push(await row.save({ transaction }))
  }
  return rows
}

// Returns the rows of the rooms that the home has now. A room without an id is looked for on its own
// floor. A home with one floor has no floors, so there it is looked for in the whole home.
async function saveRoomsOf(householdId, sent, floors, oldRooms, transaction) {
  const sentIds = sentIdsOf(sent.flatMap((floor) => floor.rooms))
  const saved = []
  for (const [index, { rooms }] of sent.entries()) {
    const floorId = floors[index]?.id ?? null
    const onThisFloor =
      floorId === null ? oldRooms : oldRooms.filter((room) => room.floorId === floorId)
    for (const room of rooms) {
      const old = findRow(isSent(room.id) ? oldRooms : onThisFloor, room, sentIds)
      const row = old ?? Room.build({ householdId })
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

const floorState = ({ name }) => name
const roomState = ({ name, kind, floorId, picture }) =>
  JSON.stringify([name, kind ?? null, floorId ?? null, picture ?? null])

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

// A room that was logged stays for its logs, and one with a picked picture to come back with it.
// Nobody can pick them any more. With isHomeEmpty, one room stays that way in any case: its row says
// that the first save is over (isFirstSave).
async function removeRooms(rooms, isHomeEmpty, transaction) {
  const logged = await LogRoom.findAll({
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

// Saves the whole set: what is not sent goes. With input.before, a change of someone else is not
// lost (refuseOutdated). Answers as listRooms.
async function saveRooms(currentUser, input) {
  const sent = readFloors(input)
  const { before } = input
  checkBefore(before)
  const { householdId } = currentUser

  // READ COMMITTED: the read of the logs in removeRooms sees a log that was saved while this waited
  // for its rooms, and the lock on the rooms does not reach into those of other households.
  const { READ_COMMITTED } = Transaction.ISOLATION_LEVELS
  await sequelize.transaction({ isolationLevel: READ_COMMITTED }, async (transaction) => {
    await lockAsAdmin(currentUser, transaction)
    // The chores first: this save can change their place, and a log locks its chore before its rooms.
    await Chore.findAll({ where: { householdId }, lock: true, transaction })
    // The ones that are not removed first, for findRow.
    const order = [
      ['isActive', 'DESC'],
      ['id', 'ASC'],
    ]
    const oldRooms = await Room.findAll({ where: { householdId }, order, lock: true, transaction })
    const oldFloors = await Floor.findAll({ where: { householdId }, order, transaction })

    // Copies, as the save changes the rows.
    const floorsNow = oldFloors.filter((floor) => floor.isActive).map((floor) => floor.toJSON())
    const roomsNow = oldRooms.filter((room) => room.isActive).map((room) => room.toJSON())

    const floors = await saveFloors(householdId, sent, oldFloors, transaction)
    const rooms = await saveRoomsOf(householdId, sent, floors, oldRooms, transaction)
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
    await placeChores(householdId, { rooms, roomsBefore: roomsNow, isFirstSave }, transaction)
  })
  return listRooms(householdId)
}

module.exports = { saveRooms }
