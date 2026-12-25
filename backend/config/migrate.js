const path = require('node:path')
const { QueryTypes } = require('sequelize')
const { Umzug, SequelizeStorage } = require('umzug')
const { sequelize } = require('../models')

// Brings the database up to date: it runs each file in migrations/ that this database did not have
// yet, in the order of their names, and writes the name down in the table "migrations".

const umzug = new Umzug({
  migrations: { glob: ['*.js', { cwd: path.join(__dirname, '../migrations') }] },
  context: sequelize,
  storage: new SequelizeStorage({ sequelize, modelName: 'Migration', tableName: 'migrations' }),
  logger: undefined,
})

const WAIT_SECONDS = 60

// Two servers can start at the same moment, such as the old and the new one of a deploy. The second
// waits here, and then finds nothing left to do. MySQL ties the lock to a connection, so the
// transaction holds one, and frees the lock by itself when that connection ends.
function onlyOneAtATime(work) {
  const lock = { replacements: { name: `migrations ${sequelize.config.database}` } }

  return sequelize.transaction(async (transaction) => {
    const ask = (sql) =>
      sequelize.query(sql, { ...lock, transaction, type: QueryTypes.SELECT, plain: true })

    const { isMine } = await ask(`SELECT GET_LOCK(:name, ${WAIT_SECONDS}) AS isMine`)
    if (isMine !== 1) {
      throw new Error(`Another start still changes the tables after ${WAIT_SECONDS} seconds.`)
    }
    try {
      return await work()
    } finally {
      await ask('SELECT RELEASE_LOCK(:name)')
    }
  })
}

// Stops here in place of an error on every page later. It finds a column that has no migration, and
// a database from before the migrations that is too old for the first one.
async function checkColumns() {
  for (const model of Object.values(sequelize.models)) {
    const columns = await model.describe()
    const missing = Object.keys(model.rawAttributes).filter((name) => !columns[name])
    if (missing.length > 0) {
      throw new Error(
        `The table ${model.tableName} has no column ${missing.join(', ')}. See "The tables" in docs/setup.md.`,
      )
    }
  }
}

// Resolves with the names of the migrations that ran now.
function migrate() {
  return onlyOneAtATime(async () => {
    const done = await umzug.up()
    await checkColumns()
    return done.map((migration) => migration.name)
  })
}

module.exports = migrate
