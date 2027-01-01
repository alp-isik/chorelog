// The picture that an admin picked for a room. The rooms that are there keep the one by their name.
async function up({ context: sequelize }) {
  const columns = await sequelize.getQueryInterface().describeTable('rooms')
  // After a stop right behind the statement, the next start finds the column there.
  if (!('picture' in columns)) {
    await sequelize.query('ALTER TABLE rooms ADD COLUMN picture varchar(30) DEFAULT NULL')
  }
}

module.exports = { up }
