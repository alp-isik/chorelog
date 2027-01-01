// The floors and rooms of a household, and the rooms of each log. IF NOT EXISTS: after a stop
// halfway, the next start makes only what is missing.
const TABLES = [
  `CREATE TABLE IF NOT EXISTS floors (
    id int NOT NULL AUTO_INCREMENT,
    name varchar(255) NOT NULL,
    position int NOT NULL,
    createdAt datetime NOT NULL,
    updatedAt datetime NOT NULL,
    groupId int DEFAULT NULL,
    PRIMARY KEY (id),
    KEY groupId (groupId),
    CONSTRAINT floors_ibfk_1 FOREIGN KEY (groupId) REFERENCES \`groups\` (id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,
  `CREATE TABLE IF NOT EXISTS rooms (
    id int NOT NULL AUTO_INCREMENT,
    name varchar(255) NOT NULL,
    kind varchar(20) DEFAULT NULL,
    position int NOT NULL,
    isActive tinyint(1) NOT NULL DEFAULT '1',
    createdAt datetime NOT NULL,
    updatedAt datetime NOT NULL,
    groupId int DEFAULT NULL,
    floorId int DEFAULT NULL,
    PRIMARY KEY (id),
    KEY groupId (groupId),
    KEY floorId (floorId),
    CONSTRAINT rooms_ibfk_1 FOREIGN KEY (groupId) REFERENCES \`groups\` (id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT rooms_ibfk_2 FOREIGN KEY (floorId) REFERENCES floors (id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,
  `CREATE TABLE IF NOT EXISTS completion_rooms (
    completionId int NOT NULL,
    roomId int NOT NULL,
    PRIMARY KEY (completionId, roomId),
    KEY roomId (roomId),
    CONSTRAINT completion_rooms_ibfk_1 FOREIGN KEY (completionId) REFERENCES task_completions (id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT completion_rooms_ibfk_2 FOREIGN KEY (roomId) REFERENCES rooms (id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,
]

async function up({ context: sequelize }) {
  for (const table of TABLES) {
    await sequelize.query(table)
  }
}

module.exports = { up }
