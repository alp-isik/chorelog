// One room as the place of a chore, and which logs were the whole home. One statement for each table:
// after a stop between the two, the next start makes only what is missing.
async function hasColumn(sequelize, table, column) {
  const columns = await sequelize.getQueryInterface().describeTable(table)
  return column in columns
}

async function up({ context: sequelize }) {
  if (!(await hasColumn(sequelize, 'tasks', 'roomId'))) {
    await sequelize.query(
      `ALTER TABLE tasks
         MODIFY COLUMN roomScope enum('none','home','kind','room') NOT NULL DEFAULT 'none',
         ADD COLUMN roomId int DEFAULT NULL,
         ADD KEY roomId (roomId),
         ADD FOREIGN KEY (roomId) REFERENCES rooms (id) ON DELETE SET NULL ON UPDATE CASCADE`,
    )
  }
  if (!(await hasColumn(sequelize, 'task_completions', 'isWholeHome'))) {
    await sequelize.query(
      `ALTER TABLE task_completions ADD COLUMN isWholeHome tinyint(1) NOT NULL DEFAULT '0'`,
    )
  }
}

module.exports = { up }
