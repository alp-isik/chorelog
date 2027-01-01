// The rooms with a name of their own that the app now knows as a kind get it: "Guest toilet" is a
// bathroom. Only a room with no kind, by the end of its name, without a number after it: "WC 2".
// Nothing else changes: a chore of only this room stays there, and a log keeps its rooms.
async function up({ context: sequelize }) {
  await sequelize.query(
    `UPDATE rooms r
       JOIN (
         SELECT 'toilet' AS name, 'bathroom' AS kind
         UNION SELECT 'wc', 'bathroom'
         UNION SELECT 'nursery', 'kids-room'
         UNION SELECT 'kids room', 'kids-room'
         UNION SELECT 'kids'' room', 'kids-room'
         UNION SELECT 'kid''s room', 'kids-room'
         UNION SELECT 'children''s room', 'kids-room'
         UNION SELECT 'guest room', 'bedroom'
         UNION SELECT 'study', 'office'
       ) k ON CONCAT(' ', REGEXP_REPLACE(REPLACE(LOWER(r.name), '’', ''''), ' [0-9]+$', ''))
         LIKE CONCAT('% ', k.name)
       SET r.kind = k.kind
       WHERE r.kind IS NULL`,
  )
}

module.exports = { up }
