// A floor that is taken out can be hidden, as a room can. Every floor that is there stays in sight.
async function up({ context: sequelize }) {
  const columns = await sequelize.getQueryInterface().describeTable('floors')
  // After a stop right behind the statement, the next start finds the column there.
  if (!('isActive' in columns)) {
    await sequelize.query(`ALTER TABLE floors ADD COLUMN isActive tinyint(1) NOT NULL DEFAULT '1'`)
  }
}

module.exports = { up }
