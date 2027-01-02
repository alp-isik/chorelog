// The rooms of a home: reading them, and which ones a chore is done in. Saving them is in saveRooms.js.

const { isInWholeHome, isRoomFor } = require('../data/roomKinds')
const { Floor, Room } = require('../models')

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
async function findActiveRooms(householdId) {
  return Room.findAll({ where: { householdId, isActive: true }, order: [['position', 'ASC']] })
}

async function listRooms(householdId) {
  const [floors, rooms] = await Promise.all([
    Floor.findAll({ where: { householdId, isActive: true }, order: [['position', 'ASC']] }),
    findActiveRooms(householdId),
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

module.exports = { floorInclude, isWholeHome, roomsOfChore, findActiveRooms, listRooms }
