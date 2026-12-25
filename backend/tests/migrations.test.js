const mysql = require('mysql2/promise')
const mysqlAuthOptions = require('../config/mysqlAuth')

const FIRST = '2026-12-25-first-tables.js'
// Each test has its own database. The names are only used here.
const PREFIX = 'chorelog_test_tables_'
const databases = []
const connections = []
let server

beforeAll(async () => {
  server = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ...mysqlAuthOptions(),
  })
})

afterAll(async () => {
  await Promise.all(connections.map((sequelize) => sequelize.close()))
  for (const name of databases) {
    await server.query(`DROP DATABASE ${name}`)
  }
  await server.end()
})

async function newDatabase(topic) {
  const name = PREFIX + topic
  await server.query(`DROP DATABASE IF EXISTS ${name}`)
  await server.query(`CREATE DATABASE ${name}`)
  databases.push(name)
  return name
}

// What a server has that starts on this database: its own copy of the models and the migrations.
function startOn(database) {
  const before = process.env.DB_NAME
  process.env.DB_NAME = database
  let copy
  jest.isolateModules(() => {
    copy = { ...require('../models'), migrate: require('../config/migrate') }
  })
  process.env.DB_NAME = before
  connections.push(copy.sequelize)
  return copy
}

// The structure of a database, sorted by name. Without the order of the columns and the names of the
// foreign keys: those differ between databases, and nothing depends on them.
async function structureOf(database) {
  const [columns] = await server.query(
    `SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT, EXTRA, COLLATION_NAME
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME <> 'migrations' ORDER BY TABLE_NAME, COLUMN_NAME`,
    [database],
  )
  const [indexes] = await server.query(
    `SELECT TABLE_NAME, NON_UNIQUE, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS indexed
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME <> 'migrations'
     GROUP BY TABLE_NAME, INDEX_NAME, NON_UNIQUE ORDER BY TABLE_NAME, indexed`,
    [database],
  )
  const [links] = await server.query(
    `SELECT k.TABLE_NAME, k.COLUMN_NAME, k.REFERENCED_TABLE_NAME, k.REFERENCED_COLUMN_NAME,
            r.DELETE_RULE, r.UPDATE_RULE
     FROM information_schema.KEY_COLUMN_USAGE k
     JOIN information_schema.REFERENTIAL_CONSTRAINTS r
       ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
     WHERE k.TABLE_SCHEMA = ? ORDER BY k.TABLE_NAME, k.COLUMN_NAME`,
    [database],
  )
  return { columns, indexes, links }
}

test('the migrations make the tables that the models describe', async () => {
  const byMigrations = await newDatabase('migrated')
  const byModels = await newDatabase('models')

  await startOn(byMigrations).migrate()
  await startOn(byModels).sequelize.sync()

  const structure = await structureOf(byMigrations)
  expect(structure.columns.length).toBeGreaterThan(0)
  expect(structure).toEqual(await structureOf(byModels))
})

test('a second start runs nothing again', async () => {
  const database = await newDatabase('twice')

  expect(await startOn(database).migrate()).toEqual([FIRST])
  expect(await startOn(database).migrate()).toEqual([])
})

test('a database from before the migrations keeps its rows, and the first one counts as done', async () => {
  const database = await newDatabase('old')
  const { sequelize, migrate, Group, User } = startOn(database)
  await sequelize.sync({ alter: true })
  const group = await Group.create({ name: 'Old home', timeZone: 'Europe/Oslo' })
  const person = { username: 'Nora', email: 'nora@test.com', passwordHash: 'x', groupId: group.id }
  await User.create(person)
  const before = await structureOf(database)

  expect(await migrate()).toEqual([FIRST])

  expect(await structureOf(database)).toEqual(before)
  expect(await User.count({ where: { username: 'Nora', groupId: group.id } })).toBe(1)
  expect(await migrate()).toEqual([])
})

test('two starts at the same moment run each migration once', async () => {
  const database = await newDatabase('both')

  const ran = await Promise.all([startOn(database).migrate(), startOn(database).migrate()])

  expect(ran.flat()).toEqual([FIRST])
})

test('a migration that fails halfway says which one, and runs again at the next start', async () => {
  const database = await newDatabase('half')
  // The table of the households is made first. The users can't link to this one.
  await server.query(`CREATE TABLE ${database}.\`groups\` (id varchar(5) PRIMARY KEY)`)

  await expect(startOn(database).migrate()).rejects.toThrow(`Migration ${FIRST} (up) failed`)

  await server.query(`DROP TABLE ${database}.\`groups\``)
  expect(await startOn(database).migrate()).toEqual([FIRST])
})

test('a table without a column of its model stops the start', async () => {
  const database = await newDatabase('behind')
  await startOn(database).migrate()
  await server.query(`ALTER TABLE ${database}.users DROP COLUMN color`)

  await expect(startOn(database).migrate()).rejects.toThrow('The table users has no column color')
})
