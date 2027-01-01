// Before this day, a household stayed when the last person left it. Nobody can open those: they
// have no invite code, and not one row in users points to them. Their chores, logs and notes go too
// (ON DELETE CASCADE).
async function up({ context: sequelize }) {
  await sequelize.query(`
    DELETE FROM \`groups\`
    WHERE inviteCode IS NULL
      AND NOT EXISTS (SELECT 1 FROM users WHERE users.groupId = \`groups\`.id)`)
}

module.exports = { up }
