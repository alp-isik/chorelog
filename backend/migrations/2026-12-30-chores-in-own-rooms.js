// In a home that has a room and a group with one name, such as "Garden", the chores of the group with
// no place move to the room. A save of the rooms does the same for a new room (services/rooms.js). No
// points change: not a chore with other points for a room. A name that two rooms have is left alone.
// CAST: compared with its accents, as the app does it.
async function up({ context: sequelize }) {
  await sequelize.query(
    `UPDATE tasks t
       JOIN categories c ON c.id = t.categoryId
       JOIN (
         SELECT groupId, name, MIN(id) AS id FROM rooms
         WHERE isActive = 1
         GROUP BY groupId, name
         HAVING COUNT(*) = 1 AND MIN(kind) IS NULL
       ) r ON r.groupId = t.groupId
         AND CAST(LOWER(r.name) AS BINARY) = CAST(LOWER(c.name) AS BINARY)
       LEFT JOIN rooms own ON own.id = t.roomId AND own.isActive = 1
       SET t.roomScope = 'room', t.roomId = r.id
       WHERE t.roomScope IN ('none', 'room') AND own.id IS NULL
         AND (t.roomPoints IS NULL OR t.roomPoints = t.basePoints)`,
  )
}

module.exports = { up }
