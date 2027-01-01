// Where a chore is done, and what it gives for one room.
async function up({ context: sequelize }) {
  const columns = await sequelize.getQueryInterface().describeTable('tasks')
  // After a stop right behind the statement, the next start finds the columns there.
  if (!('roomScope' in columns)) {
    await sequelize.query(
      `ALTER TABLE tasks
         ADD COLUMN roomScope enum('none','home','kind') NOT NULL DEFAULT 'none',
         ADD COLUMN roomKind varchar(20) DEFAULT NULL,
         ADD COLUMN roomPoints int DEFAULT NULL`,
    )
  }
}

module.exports = { up }
