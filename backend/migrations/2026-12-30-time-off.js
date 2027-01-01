// The days off that people mark, and the day each person joined the household. Nobody knows that
// day for the people who are in one already: it stays empty.
async function up({ context: sequelize }) {
  await sequelize.query(
    `CREATE TABLE IF NOT EXISTS days_off (
      id int NOT NULL AUTO_INCREMENT,
      firstDay date NOT NULL,
      lastDay date NOT NULL,
      createdAt datetime NOT NULL,
      updatedAt datetime NOT NULL,
      groupId int NOT NULL,
      userId int NOT NULL,
      PRIMARY KEY (id),
      KEY groupId (groupId),
      KEY userId (userId),
      CONSTRAINT days_off_ibfk_1 FOREIGN KEY (groupId) REFERENCES \`groups\` (id) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT days_off_ibfk_2 FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,
  )

  const columns = await sequelize.getQueryInterface().describeTable('users')
  // After a stop right behind the statement, the next start finds the column there.
  if (!('joinedAt' in columns)) {
    await sequelize.query('ALTER TABLE users ADD COLUMN joinedAt datetime DEFAULT NULL')
  }
}

module.exports = { up }
