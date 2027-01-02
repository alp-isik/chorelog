// The tables, the columns and the indexes get the names that the app uses on the screen: a household,
// a chore, a log and its note. Before, they were a group, a task, a completion and its comment. No row
// changes, and MySQL moves the foreign keys along.
//
// MySQL can't take a change of a table back. So each step first looks what still has an old name, and
// after a stop halfway, the next start goes on from there.

const { QueryTypes } = require('sequelize')

const TABLES = {
  groups: 'households',
  tasks: 'chores',
  task_options: 'chore_options',
  task_completions: 'logs',
  completion_rooms: 'log_rooms',
}

// In every table that has one: groupId is in 7 of them.
const COLUMNS = {
  groupId: 'householdId',
  taskId: 'choreId',
  completionId: 'logId',
  completedAt: 'doneAt',
  comment: 'note',
  requiresComment: 'requiresNote',
}

// The index of a foreign key has the name of its column.
const INDEXES = {
  groupId: 'householdId',
  taskId: 'choreId',
  groups_invite_code: 'households_invite_code',
  categories_group_name: 'categories_household_name',
  tasks_request: 'chores_request',
  task_completions_request: 'logs_request',
  task_completions_last_log: 'logs_last_log',
}

// The rows of information_schema for this database that still have one of these old names.
function findOld(sequelize, view, column, names) {
  return sequelize.query(
    `SELECT DISTINCT TABLE_NAME AS tableName, ${column} AS oldName FROM information_schema.${view}
     WHERE TABLE_SCHEMA = DATABASE() AND ${column} IN (:oldNames)`,
    { replacements: { oldNames: Object.keys(names) }, type: QueryTypes.SELECT },
  )
}

// All of them in one statement: every table gets its new name, or none does.
async function renameTables(sequelize) {
  const old = await findOld(sequelize, 'TABLES', 'TABLE_NAME', TABLES)
  if (old.length > 0) {
    const renames = old.map(({ oldName }) => `\`${oldName}\` TO ${TABLES[oldName]}`)
    await sequelize.query(`RENAME TABLE ${renames.join(', ')}`)
  }
}

// One statement for each table.
async function renameParts(sequelize) {
  const columns = await findOld(sequelize, 'COLUMNS', 'COLUMN_NAME', COLUMNS)
  const indexes = await findOld(sequelize, 'STATISTICS', 'INDEX_NAME', INDEXES)
  const renamesOf = new Map()
  const add = (tableName, rename) =>
    renamesOf.set(tableName, [...(renamesOf.get(tableName) ?? []), rename])
  for (const { tableName, oldName } of columns) {
    add(tableName, `RENAME COLUMN ${oldName} TO ${COLUMNS[oldName]}`)
  }
  for (const { tableName, oldName } of indexes) {
    add(tableName, `RENAME INDEX ${oldName} TO ${INDEXES[oldName]}`)
  }
  for (const [tableName, renames] of renamesOf) {
    await sequelize.query(`ALTER TABLE ${tableName} ${renames.join(', ')}`)
  }
}

// When a chore is deleted, MySQL takes its logs and its options along, in the order of the names of
// these foreign keys. The logs must go first: an option that goes empties selectedOptionId of its logs,
// and MySQL refuses that change of a log whose chore is gone. task_completions came before
// task_options by luck, but logs comes after chore_options. So the key of the options gets a name
// after "logs".
const OPTIONS_KEY = 'options_of_chore'

async function putLogsFirst(sequelize) {
  const keys = await sequelize.query(
    `SELECT CONSTRAINT_NAME AS name FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'chore_options' AND COLUMN_NAME = 'choreId'
       AND REFERENCED_TABLE_NAME = 'chores'`,
    { type: QueryTypes.SELECT },
  )
  if (keys.some(({ name }) => name === OPTIONS_KEY)) {
    return
  }
  const drops = keys.map(({ name }) => `DROP FOREIGN KEY ${name}, `)
  await sequelize.query(
    `ALTER TABLE chore_options ${drops.join('')}ADD CONSTRAINT ${OPTIONS_KEY}
       FOREIGN KEY (choreId) REFERENCES chores (id) ON DELETE CASCADE ON UPDATE CASCADE`,
  )
}

async function up({ context: sequelize }) {
  await renameTables(sequelize)
  await renameParts(sequelize)
  await putLogsFirst(sequelize)
}

module.exports = { up }
