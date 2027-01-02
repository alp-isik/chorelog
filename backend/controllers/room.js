const roomService = require('../services/rooms')
const roomStats = require('../services/roomStats')
const saveRoomsService = require('../services/saveRooms')

// GET /api/rooms
async function listRooms(req, res) {
  const home = await roomService.listRooms(req.user.groupId)

  res.json(home)
}

// PUT /api/rooms
// The whole set at once: { rooms: [...] }, or { floors: [{ name, rooms: [...] }] }.
async function saveRooms(req, res) {
  const home = await saveRoomsService.saveRooms(req.user, req.body)

  res.json(home)
}

// GET /api/rooms/stats
async function getLastLogs(req, res) {
  const stats = await roomStats.lastLogOfRooms(req.user.groupId)

  res.json(stats)
}

// GET /api/rooms/:id/stats?period=month (the periods of GET /api/stats)
async function getRoomStats(req, res) {
  const { period, from, to } = req.query
  const stats = await roomStats.statsForRoom(req.user.groupId, req.params.id, period, from, to)

  res.json(stats)
}

module.exports = { listRooms, saveRooms, getLastLogs, getRoomStats }
