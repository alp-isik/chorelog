// In a home that saved its rooms, the common chores of the laundry get the room where they are done.
// The first save does it for the others (services/rooms.js). In a home without that room they stay in
// Laundry. No points change: not a chore with other points for a room. updatedAt stays, as the list
// of archived chores is in its order.
// BINARY: only the exact names, as the app compares them.
async function up({ context: sequelize }) {
  await sequelize.query(
    `UPDATE tasks t
       JOIN (
         SELECT 'Start a wash' AS name, 'laundry-room' AS kind
         UNION SELECT 'Hang up the laundry', 'laundry-room'
         UNION SELECT 'Fold the laundry', 'laundry-room'
         UNION SELECT 'Change the bed sheets', 'bedroom'
       ) k ON CAST(k.name AS BINARY) = CAST(t.name AS BINARY)
       LEFT JOIN categories c ON c.id = t.categoryId
       SET t.roomScope = 'kind', t.roomKind = k.kind
       WHERE t.roomScope = 'none' AND t.hasOptions = 0
         AND (c.id IS NULL OR LOWER(c.name) = 'laundry')
         AND (t.roomPoints IS NULL OR t.roomPoints = t.basePoints)
         AND EXISTS (SELECT 1 FROM rooms r WHERE r.groupId = t.groupId)`,
  )
}

module.exports = { up }
