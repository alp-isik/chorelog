// The chores of the homes that exist get their places, and their old logs say if they were the whole
// home. No points change: a log keeps its rooms, and a chore gives the same in one room as before.
// updatedAt stays, as the list of archived chores is in its order.

const SHOPPING = `t.name = 'Grocery shopping' AND c.name = 'Kitchen' AND t.roomScope = 'none'`

const STEPS = [
  // "Grocery shopping" is done in no room.
  `INSERT INTO categories (name, groupId, createdAt, updatedAt)
     SELECT DISTINCT 'Shopping', t.groupId, UTC_TIMESTAMP(), UTC_TIMESTAMP()
     FROM tasks t JOIN categories c ON c.id = t.categoryId
     WHERE ${SHOPPING} AND NOT EXISTS (
       SELECT 1 FROM categories s WHERE s.groupId = t.groupId AND s.name = 'Shopping'
     )`,
  `UPDATE tasks t
     JOIN categories c ON c.id = t.categoryId
     JOIN categories s ON s.groupId = t.groupId AND s.name = 'Shopping'
     SET t.categoryId = s.id
     WHERE ${SHOPPING}`,

  // The other chores of a category that is a kind of room, in a home that saved its rooms. The first
  // save does it for the others (services/rooms.js). Not one with other points for a room: its next
  // log would give those.
  `UPDATE tasks t
     JOIN categories c ON c.id = t.categoryId
     JOIN (
       SELECT 'Kitchen' AS name, 'kitchen' AS kind
       UNION SELECT 'Living room', 'living-room'
       UNION SELECT 'Bedroom', 'bedroom'
       UNION SELECT 'Bathroom', 'bathroom'
       UNION SELECT 'Hallway', 'hallway'
       UNION SELECT 'Office', 'office'
       UNION SELECT 'Kids'' room', 'kids-room'
       UNION SELECT 'Laundry room', 'laundry-room'
       UNION SELECT 'Balcony', 'balcony'
       UNION SELECT 'Basement', 'basement'
     ) k ON LOWER(k.name) = LOWER(c.name)
     SET t.roomScope = 'kind', t.roomKind = k.kind
     WHERE t.roomScope = 'none'
       AND (t.roomPoints IS NULL OR t.roomPoints = t.basePoints)
       AND EXISTS (SELECT 1 FROM rooms r WHERE r.groupId = t.groupId)`,

  // The logs that have exactly the rooms of the whole home of now.
  `UPDATE task_completions l
     JOIN tasks t ON t.id = l.taskId
     JOIN (
       SELECT groupId, COUNT(*) AS roomCount FROM rooms
       WHERE isActive = 1 AND (kind IS NULL OR kind NOT IN ('balcony', 'basement'))
       GROUP BY groupId
     ) h ON h.groupId = t.groupId
     JOIN (
       SELECT p.completionId, COUNT(*) AS roomCount,
              SUM(r.isActive = 1 AND (r.kind IS NULL OR r.kind NOT IN ('balcony', 'basement'))) AS inHome
       FROM completion_rooms p JOIN rooms r ON r.id = p.roomId
       GROUP BY p.completionId
     ) m ON m.completionId = l.id
     SET l.isWholeHome = 1
     WHERE h.roomCount > 1 AND m.roomCount = h.roomCount AND m.inHome = h.roomCount`,
]

// All of it or nothing.
async function up({ context: sequelize }) {
  await sequelize.transaction(async (transaction) => {
    for (const step of STEPS) {
      await sequelize.query(step, { transaction })
    }
  })
}

module.exports = { up }
