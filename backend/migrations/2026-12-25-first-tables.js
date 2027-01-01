// The tables of the app as they were on 2026-12-25. A database from before the migrations has
// them already: IF NOT EXISTS leaves them and their rows alone. In this order, because a foreign
// key needs its other table first.
const TABLES = [
  `CREATE TABLE IF NOT EXISTS \`groups\` (
    id int NOT NULL AUTO_INCREMENT,
    name varchar(255) NOT NULL,
    inviteCode varchar(8) DEFAULT NULL,
    timeZone varchar(255) NOT NULL DEFAULT 'UTC',
    createdAt datetime NOT NULL,
    updatedAt datetime NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY groups_invite_code (inviteCode)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,
  `CREATE TABLE IF NOT EXISTS users (
    id int NOT NULL AUTO_INCREMENT,
    username varchar(255) NOT NULL,
    email varchar(255) NOT NULL,
    passwordHash varchar(255) NOT NULL,
    role enum('owner','admin','member') DEFAULT NULL,
    color enum('blue','green','yellow','orange','pink','purple','teal','brown') DEFAULT NULL,
    isActive tinyint(1) NOT NULL DEFAULT '1',
    tokenVersion int NOT NULL DEFAULT '0',
    createdAt datetime NOT NULL,
    updatedAt datetime NOT NULL,
    groupId int DEFAULT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY users_email (email),
    KEY groupId (groupId),
    CONSTRAINT users_ibfk_1 FOREIGN KEY (groupId) REFERENCES \`groups\` (id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,
  `CREATE TABLE IF NOT EXISTS categories (
    id int NOT NULL AUTO_INCREMENT,
    name varchar(255) NOT NULL,
    picture varchar(30) DEFAULT NULL,
    createdAt datetime NOT NULL,
    updatedAt datetime NOT NULL,
    groupId int DEFAULT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY categories_group_name (groupId,name),
    CONSTRAINT categories_ibfk_1 FOREIGN KEY (groupId) REFERENCES \`groups\` (id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,
  `CREATE TABLE IF NOT EXISTS tasks (
    id int NOT NULL AUTO_INCREMENT,
    name varchar(255) NOT NULL,
    description text,
    basePoints int NOT NULL,
    priority enum('low','medium','high') NOT NULL DEFAULT 'low',
    hasOptions tinyint(1) NOT NULL DEFAULT '0',
    requiresComment tinyint(1) NOT NULL DEFAULT '0',
    membersAddOptions tinyint(1) NOT NULL DEFAULT '0',
    isActive tinyint(1) NOT NULL DEFAULT '1',
    requestId varchar(64) DEFAULT NULL,
    createdAt datetime NOT NULL,
    updatedAt datetime NOT NULL,
    groupId int DEFAULT NULL,
    categoryId int DEFAULT NULL,
    createdByUserId int DEFAULT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY tasks_request (createdByUserId,groupId,requestId),
    KEY groupId (groupId),
    KEY categoryId (categoryId),
    CONSTRAINT tasks_ibfk_1 FOREIGN KEY (groupId) REFERENCES \`groups\` (id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT tasks_ibfk_2 FOREIGN KEY (categoryId) REFERENCES categories (id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT tasks_ibfk_3 FOREIGN KEY (createdByUserId) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,
  `CREATE TABLE IF NOT EXISTS task_options (
    id int NOT NULL AUTO_INCREMENT,
    label varchar(255) NOT NULL,
    points int NOT NULL,
    followsPoints tinyint(1) NOT NULL DEFAULT '0',
    kindKey varchar(20) DEFAULT NULL,
    parentId int DEFAULT NULL,
    isActive tinyint(1) NOT NULL DEFAULT '1',
    createdAt datetime NOT NULL,
    updatedAt datetime NOT NULL,
    taskId int DEFAULT NULL,
    PRIMARY KEY (id),
    KEY parentId (parentId),
    KEY taskId (taskId),
    CONSTRAINT task_options_ibfk_1 FOREIGN KEY (parentId) REFERENCES task_options (id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT task_options_ibfk_2 FOREIGN KEY (taskId) REFERENCES tasks (id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,
  `CREATE TABLE IF NOT EXISTS task_completions (
    id int NOT NULL AUTO_INCREMENT,
    quantity int NOT NULL DEFAULT '1',
    comment text,
    completedAt datetime NOT NULL,
    requestId varchar(64) DEFAULT NULL,
    createdAt datetime NOT NULL,
    updatedAt datetime NOT NULL,
    taskId int DEFAULT NULL,
    selectedOptionId int DEFAULT NULL,
    userId int DEFAULT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY task_completions_request (userId,taskId,requestId),
    KEY selectedOptionId (selectedOptionId),
    KEY task_completions_last_log (taskId,selectedOptionId,completedAt),
    CONSTRAINT task_completions_ibfk_1 FOREIGN KEY (taskId) REFERENCES tasks (id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT task_completions_ibfk_2 FOREIGN KEY (selectedOptionId) REFERENCES task_options (id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT task_completions_ibfk_3 FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,
]

async function up({ context: sequelize }) {
  for (const table of TABLES) {
    await sequelize.query(table)
  }
}

module.exports = { up }
