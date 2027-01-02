const mysql = require('mysql2/promise')
const mysqlAuthOptions = require('../config/mysqlAuth')

const FIRST = '2026-12-25-first-tables.js'
const RESET = '2026-12-25-password-reset.js'
const REMOVE_EMPTY = '2026-12-25-remove-empty-households.js'
const TRIALS = '2026-12-25-trial-households.js'
const CHORE_ROOMS = '2026-12-29-chore-rooms.js'
const ROOMS = '2026-12-29-rooms.js'
const OWN_ROOM = '2026-12-30-chore-own-room.js'
const PLACES = '2026-12-30-chore-places.js'
const IN_OWN_ROOMS = '2026-12-30-chores-in-own-rooms.js'
const LAUNDRY = '2026-12-30-laundry-in-rooms.js'
const POINTS_HIDDEN = '2026-12-30-points-hidden.js'
const KINDS = '2026-12-30-room-kinds-by-name.js'
const ROOM_PICTURES = '2026-12-30-room-pictures.js'
const TIME_OFF = '2026-12-30-time-off.js'
const HIDDEN_FLOORS = '2027-01-01-hidden-floors.js'
const NEW_NAMES = '2027-01-02-names-of-the-app.js'
const ALL = [
  FIRST,
  RESET,
  REMOVE_EMPTY,
  TRIALS,
  CHORE_ROOMS,
  ROOMS,
  OWN_ROOM,
  PLACES,
  IN_OWN_ROOMS,
  LAUNDRY,
  POINTS_HIDDEN,
  KINDS,
  ROOM_PICTURES,
  TIME_OFF,
  HIDDEN_FLOORS,
  NEW_NAMES,
]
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

// The tables with their names from before the migration NEW_NAMES: each step is one statement.
const OLD_NAMES = [
  `ALTER TABLE households RENAME INDEX households_invite_code TO groups_invite_code`,
  `ALTER TABLE users RENAME COLUMN householdId TO groupId, RENAME INDEX householdId TO groupId`,
  `ALTER TABLE categories RENAME COLUMN householdId TO groupId,
     RENAME INDEX categories_household_name TO categories_group_name`,
  `ALTER TABLE chores RENAME COLUMN householdId TO groupId,
     RENAME COLUMN requiresNote TO requiresComment, RENAME INDEX householdId TO groupId,
     RENAME INDEX chores_request TO tasks_request`,
  `ALTER TABLE chore_options RENAME COLUMN choreId TO taskId, RENAME INDEX choreId TO taskId`,
  `ALTER TABLE logs RENAME COLUMN choreId TO taskId, RENAME COLUMN doneAt TO completedAt,
     RENAME COLUMN note TO comment, RENAME INDEX logs_request TO task_completions_request,
     RENAME INDEX logs_last_log TO task_completions_last_log`,
  `ALTER TABLE log_rooms RENAME COLUMN logId TO completionId`,
  `ALTER TABLE floors RENAME COLUMN householdId TO groupId, RENAME INDEX householdId TO groupId`,
  `ALTER TABLE rooms RENAME COLUMN householdId TO groupId, RENAME INDEX householdId TO groupId`,
  `ALTER TABLE days_off RENAME COLUMN householdId TO groupId, RENAME INDEX householdId TO groupId`,
  `RENAME TABLE households TO \`groups\``,
  `RENAME TABLE chores TO tasks`,
  `RENAME TABLE chore_options TO task_options`,
  `RENAME TABLE logs TO task_completions`,
  `RENAME TABLE log_rooms TO completion_rooms`,
]

// NEW_NAMES also gives this foreign key a name of its own. Back to the one that MySQL gave it.
const OLD_KEY = `ALTER TABLE chore_options DROP FOREIGN KEY options_of_chore,
  ADD CONSTRAINT chore_options_ibfk_2 FOREIGN KEY (choreId) REFERENCES chores (id)
    ON DELETE CASCADE ON UPDATE CASCADE`

async function giveOldNames(database, steps = OLD_NAMES) {
  await server.query(`USE ${database}`)
  for (const step of steps) {
    await server.query(step)
  }
}

// The next start runs these migrations again. The older ones know only the old names.
async function forget(database, names) {
  await giveOldNames(database, [OLD_KEY, ...OLD_NAMES])
  await server.query(`DELETE FROM ${database}.migrations WHERE name IN (?)`, [
    [...names, NEW_NAMES],
  ])
}

// The tables as they were before the migration OWN_ROOM.
async function dropOwnRoom(database) {
  const [[{ name }]] = await server.query(
    `SELECT CONSTRAINT_NAME AS name FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'chores' AND COLUMN_NAME = 'roomId'
       AND REFERENCED_TABLE_NAME = 'rooms'`,
    [database],
  )
  await server.query(`ALTER TABLE ${database}.chores DROP FOREIGN KEY ${name}`)
  await server.query(`ALTER TABLE ${database}.chores DROP COLUMN roomId`)
  await server.query(`ALTER TABLE ${database}.logs DROP COLUMN isWholeHome`)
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

  expect(await startOn(database).migrate()).toEqual(ALL)
  expect(await startOn(database).migrate()).toEqual([])
})

test('a start after a stop right behind a new column goes on', async () => {
  const database = await newDatabase('stopped')
  await startOn(database).migrate()
  const stopped = [CHORE_ROOMS, POINTS_HIDDEN, TIME_OFF, HIDDEN_FLOORS]
  await forget(database, stopped)

  expect(await startOn(database).migrate()).toEqual([...stopped, NEW_NAMES])
})

test('a database from before the migrations keeps its rows, and the first one counts as done', async () => {
  const database = await newDatabase('old')
  const { sequelize, migrate, Household, User } = startOn(database)
  await sequelize.sync({ alter: true })
  const now = await structureOf(database)
  // A later migration adds it.
  await server.query(`ALTER TABLE ${database}.households DROP COLUMN trialEndsAt`)
  const fields = ['name', 'inviteCode', 'timeZone']
  const home = (name, inviteCode = null) =>
    Household.create({ name, inviteCode, timeZone: 'Europe/Oslo' }, { fields })
  const household = await home('Old home')
  const person = {
    username: 'Nora',
    email: 'nora@test.com',
    passwordHash: 'x',
    householdId: household.id,
  }
  await User.create(person)
  // These too.
  await server.query(
    `ALTER TABLE ${database}.users DROP COLUMN resetTokenHash, DROP COLUMN resetEndsAt`,
  )
  await dropOwnRoom(database)
  await server.query(
    `ALTER TABLE ${database}.chores
       DROP COLUMN roomScope, DROP COLUMN roomKind, DROP COLUMN roomPoints`,
  )
  await giveOldNames(database)

  expect(await migrate()).toEqual(ALL)

  expect(await structureOf(database)).toEqual(now)
  expect(await User.count({ where: { username: 'Nora', householdId: household.id } })).toBe(1)
  expect(await migrate()).toEqual([])
})

test('only the households that nobody is in and nobody can join go away, with their chores and logs', async () => {
  const database = await newDatabase('empty')
  const { migrate, Household, User, Chore, Log } = startOn(database)
  await migrate()
  const home = (name, inviteCode = null) => Household.create({ name, inviteCode })
  const person = (name, householdId, isActive = true) =>
    User.create({
      username: name,
      email: `${name}@test.com`,
      passwordHash: 'x',
      householdId,
      isActive,
    })
  const [empty, withPerson, withDeleted, withCode] = [
    await home('Empty'),
    await home('With a person'),
    await home('With a deleted person'),
    await home('With a code', 'BCDFGHJK'),
  ]
  const nora = await person('nora', withPerson.id)
  await person('elias', withDeleted.id, false)
  for (const { id } of [empty, withPerson, withDeleted, withCode]) {
    const chore = await Chore.create({ name: 'Dishes', basePoints: 1, householdId: id })
    await Log.create({ choreId: chore.id, userId: nora.id, note: 'A note' })
  }

  await forget(database, [REMOVE_EMPTY])
  expect(await migrate()).toEqual([REMOVE_EMPTY, NEW_NAMES])

  const left = await Household.findAll({ order: ['id'] })
  expect(left.map(({ name }) => name)).toEqual([
    'With a person',
    'With a deleted person',
    'With a code',
  ])
  expect(await Chore.count()).toBe(3)
  expect(await Log.count()).toBe(3)
  expect(await User.count()).toBe(2)
})

// What a log is worth, for each log of a household: { log id: points }.
function pointsOfLogs(server, householdId) {
  let points
  jest.isolateModules(() => {
    points = { ...require('../services/points') }
  })
  return server.Log.findAll({
    include: [
      { model: server.Chore, as: 'chore', where: { householdId } },
      { model: server.ChoreOption, as: 'option' },
      { model: server.LogRoom, as: 'places' },
    ],
  }).then((logs) =>
    Object.fromEntries(
      logs.map(({ id, chore, option, quantity, places }) => [
        id,
        points.calculatePoints(chore, option, quantity, places.length),
      ]),
    ),
  )
}

test('the chores of a home that exists get their places, and no log gets other points', async () => {
  const database = await newDatabase('places')
  const start = startOn(database)
  const { migrate, Category, LogRoom, Household, Room, Chore, Log } = start
  const { ChoreOption, User } = start
  await migrate()

  // A home of 3 rooms, or of none.
  async function fill(name, roomKinds) {
    const { id: householdId } = await Household.create({ name, inviteCode: name })
    const person = { username: name, email: `${name}@test.com`, passwordHash: 'x', householdId }
    const { id: userId } = await User.create(person)
    const rooms = []
    for (const [position, kind] of roomKinds.entries()) {
      rooms.push(await Room.create({ name: kind, kind, position, householdId }))
    }
    const category = async (label) => (await Category.create({ name: label, householdId })).id
    const [kitchen, bathroom, own] = [
      await category('KITCHEN'),
      await category('Bathroom'),
      await category('Dishes'),
    ]
    const addChore = (label, categoryId, fields) =>
      Chore.create({ name: label, categoryId, basePoints: 3, householdId, ...fields })
    const chores = {
      dinner: await addChore('Make dinner', kitchen, { hasOptions: true, membersAddOptions: true }),
      groceries: await addChore('Grocery shopping', kitchen),
      oldFloor: await addChore('Old floor', kitchen, { roomPoints: 1 }),
      sink: await addChore('Clean the sink', bathroom, { isActive: false }),
      dishes: await addChore('Wash the dishes', own),
      vacuum: await addChore('Vacuum', kitchen, { roomScope: 'home', roomPoints: 1 }),
      plants: await addChore('Water the plants', null),
    }
    const pasta = await ChoreOption.create({ choreId: chores.dinner.id, label: 'Pasta', points: 5 })
    const log = async (chore, inRooms = [], fields = {}) => {
      const { id } = await Log.create({ choreId: chore.id, userId, ...fields })
      const places = inRooms.map((room) => ({ logId: id, roomId: room.id }))
      await LogRoom.bulkCreate(places)
      return id
    }
    for (const chore of Object.values(chores)) {
      await log(chore, [], { quantity: 2 })
    }
    await log(chores.dinner, [], { selectedOptionId: pasta.id })
    const [first, second] = rooms
    const inAll = rooms.length > 0 ? await log(chores.vacuum, [first, second]) : null
    const inOne = rooms.length > 0 ? await log(chores.oldFloor, [first]) : null
    const withBalcony = rooms.length > 0 ? await log(chores.vacuum, rooms) : null
    return { householdId, chores, logs: { inAll, inOne, withBalcony } }
  }
  const homes = [await fill('with', ['kitchen', 'bathroom', 'balcony']), await fill('without', [])]
  const pointsNow = () =>
    Promise.all(homes.map(({ householdId }) => pointsOfLogs(start, householdId)))
  const placesNow = ({ householdId }) =>
    Chore.findAll({ where: { householdId }, order: ['id'], include: ['category'] }).then((chores) =>
      chores.map((chore) => [
        chore.name,
        chore.roomScope,
        chore.roomKind,
        chore.category?.name ?? null,
      ]),
    )
  const before = await pointsNow()
  expect(Object.keys(before[0])).toHaveLength(11)
  await dropOwnRoom(database)
  await forget(database, [OWN_ROOM, PLACES])

  expect(await migrate()).toEqual([OWN_ROOM, PLACES, NEW_NAMES])

  expect(await pointsNow()).toEqual(before)
  expect(await placesNow(homes[0])).toEqual([
    ['Make dinner', 'kind', 'kitchen', 'KITCHEN'],
    ['Grocery shopping', 'none', null, 'Shopping'],
    ['Old floor', 'none', null, 'KITCHEN'],
    ['Clean the sink', 'kind', 'bathroom', 'Bathroom'],
    ['Wash the dishes', 'none', null, 'Dishes'],
    ['Vacuum', 'home', null, 'KITCHEN'],
    ['Water the plants', 'none', null, null],
  ])
  const placesWithout = [
    ['Make dinner', 'none', null, 'KITCHEN'],
    ['Grocery shopping', 'none', null, 'Shopping'],
    ['Old floor', 'none', null, 'KITCHEN'],
    ['Clean the sink', 'none', null, 'Bathroom'],
    ['Wash the dishes', 'none', null, 'Dishes'],
    ['Vacuum', 'home', null, 'KITCHEN'],
    ['Water the plants', 'none', null, null],
  ]
  expect(await placesNow(homes[1])).toEqual(placesWithout)
  const wholeHome = await Log.findAll({ where: { isWholeHome: true } })
  expect(wholeHome.map(({ id }) => id)).toEqual([homes[0].logs.inAll])

  // After a stop right at the end, the next start runs both again.
  await forget(database, [OWN_ROOM, PLACES])
  expect(await migrate()).toEqual([OWN_ROOM, PLACES, NEW_NAMES])
  expect(await pointsNow()).toEqual(before)
  expect(await placesNow(homes[1])).toEqual(placesWithout)
  expect(await Category.count({ where: { name: 'Shopping' } })).toBe(2)
  expect(await migrate()).toEqual([])
})

test('a room with the name of a category gets its chores, and no log gets other points', async () => {
  const database = await newDatabase('own_rooms')
  const start = startOn(database)
  const { migrate, Category, Household, Room, Chore, Log, User } = start
  await migrate()

  const { id: householdId } = await Household.create({ name: 'Home', inviteCode: 'home' })
  const person = { username: 'nora', email: 'nora@test.com', passwordHash: 'x', householdId }
  const { id: userId } = await User.create(person)
  const room = (name, fields) => Room.create({ name, position: 0, householdId, ...fields })
  const garden = await room('garden')
  const shed = await room('Shed')
  const oldGarden = await room('Garden', { isActive: false })
  for (const [name, kind] of [
    ['Attic', null],
    ['Attic', null],
    ['Terrace', 'balcony'],
    ['Säuna', null],
  ]) {
    await room(name, { kind })
  }
  const addChore = async (name, category, fields) => {
    const [{ id: categoryId }] = await Category.findOrCreate({
      where: { name: category, householdId },
    })
    const chore = await Chore.create({ name, categoryId, basePoints: 3, householdId, ...fields })
    await Log.create({ choreId: chore.id, userId, quantity: 2 })
  }
  await addChore('Cut grass', 'Garden')
  await addChore('Archived', 'Garden', { isActive: false })
  await addChore('In a room that is gone', 'Garden', { roomScope: 'room', roomId: oldGarden.id })
  await addChore('In the shed', 'Garden', { roomScope: 'room', roomId: shed.id })
  await addChore('Whole home', 'Garden', { roomScope: 'home', roomPoints: 1 })
  await addChore('Other points', 'Garden', { roomPoints: 1 })
  await addChore('Two rooms', 'Attic')
  await addChore('A kind of room', 'Terrace')
  await addChore('Another letter', 'Sauna')
  const before = await pointsOfLogs(start, householdId)

  await forget(database, [IN_OWN_ROOMS])
  expect(await migrate()).toEqual([IN_OWN_ROOMS, NEW_NAMES])

  const chores = await Chore.findAll({ order: ['id'] })
  expect(chores.map(({ name, roomScope, roomId }) => [name, roomScope, roomId])).toEqual([
    ['Cut grass', 'room', garden.id],
    ['Archived', 'room', garden.id],
    ['In a room that is gone', 'room', garden.id],
    ['In the shed', 'room', shed.id],
    ['Whole home', 'home', null],
    ['Other points', 'none', null],
    ['Two rooms', 'none', null],
    ['A kind of room', 'none', null],
    ['Another letter', 'none', null],
  ])
  expect(Object.keys(before)).toHaveLength(9)
  expect(await pointsOfLogs(start, householdId)).toEqual(before)
})

test('the common laundry chores get their rooms in a home with rooms, and no log gets other points', async () => {
  const database = await newDatabase('laundry')
  const start = startOn(database)
  const { migrate, Category, Household, Room, Chore, Log, User } = start
  await migrate()

  const homeWith = async (name, rooms) => {
    const { id: householdId } = await Household.create({ name, inviteCode: name })
    const person = { username: name, email: `${name}@test.com`, passwordHash: 'x', householdId }
    const { id: userId } = await User.create(person)
    for (const room of rooms) {
      await Room.create({ ...room, position: 0, householdId })
    }
    const addChore = async (choreName, categoryName, fields) => {
      const [category] = categoryName
        ? await Category.findOrCreate({ where: { name: categoryName, householdId } })
        : [null]
      const place = { categoryId: category?.id ?? null, basePoints: 3, householdId }
      const chore = await Chore.create({ name: choreName, ...place, ...fields })
      await Log.create({ choreId: chore.id, userId, quantity: 2 })
    }
    return { householdId, addChore }
  }
  const attic = { name: 'Attic', kind: null }
  const home = await homeWith('rooms', [attic])
  await home.addChore('Start a wash', 'Laundry')
  await home.addChore('Hang up the laundry', null, { isActive: false })
  await home.addChore('Change the bed sheets', 'laundry', { roomPoints: 3 })
  await home.addChore('Fold the laundry', 'Clothes')
  await home.addChore('Fold the Laundry', 'Laundry')
  await home.addChore('Fold the laundry', 'Laundry', { roomPoints: 1 })
  await home.addChore('Start a wash', 'Laundry', { hasOptions: true })
  await home.addChore('Start a wash', 'Laundry', { roomScope: 'home' })
  const noRooms = await homeWith('none', [])
  await noRooms.addChore('Start a wash', 'Laundry')
  const pointsNow = () =>
    Promise.all([home, noRooms].map(({ householdId }) => pointsOfLogs(start, householdId)))
  const before = await pointsNow()

  await forget(database, [LAUNDRY])
  expect(await migrate()).toEqual([LAUNDRY, NEW_NAMES])

  const chores = await Chore.findAll({ order: ['id'] })
  expect(chores.map(({ name, roomScope, roomKind }) => [name, roomScope, roomKind])).toEqual([
    ['Start a wash', 'kind', 'laundry-room'],
    ['Hang up the laundry', 'kind', 'laundry-room'],
    ['Change the bed sheets', 'kind', 'bedroom'],
    ['Fold the laundry', 'none', null],
    ['Fold the Laundry', 'none', null],
    ['Fold the laundry', 'none', null],
    ['Start a wash', 'none', null],
    ['Start a wash', 'home', null],
    ['Start a wash', 'none', null],
  ])
  expect(await pointsNow()).toEqual(before)
})

test('a room with a name that the app knows now gets its kind, and its chores and logs stay', async () => {
  const database = await newDatabase('kinds')
  const start = startOn(database)
  const { migrate, Household, LogRoom, Room, Chore, Log, User } = start
  await migrate()

  const { id: householdId } = await Household.create({ name: 'Home', inviteCode: 'home' })
  const person = { username: 'nora', email: 'nora@test.com', passwordHash: 'x', householdId }
  const { id: userId } = await User.create(person)
  const kinds = [
    ['Toilet', null, 'bathroom'],
    ['Guest TOILET 2', null, 'bathroom'],
    ['WC', null, 'bathroom'],
    ["Ida's nursery", null, 'kids-room'],
    ['Kids room', null, 'kids-room'],
    ['Kids’ room', null, 'kids-room'],
    ['Guest room', null, 'bedroom'],
    ['Study', null, 'office'],
    ['Case study room', null, null],
    ['Guestroom', null, null],
    ['Music room', null, null],
    // It has a kind already.
    ['Study 2', 'living-room', 'living-room'],
  ]
  const rooms = []
  for (const [position, [name, kind]] of kinds.entries()) {
    rooms.push(await Room.create({ name, kind, position, householdId }))
  }
  const addChore = (name, fields) => Chore.create({ name, basePoints: 2, householdId, ...fields })
  const paper = await addChore('Toilet paper', { roomScope: 'room', roomId: rooms[0].id })
  const toilet = await addChore('Clean the toilet', { roomScope: 'kind', roomKind: 'bathroom' })
  const vacuum = await addChore('Vacuum', { roomScope: 'home', roomPoints: 1 })
  const log = async (chore, inRooms, isWholeHome = false) => {
    const { id } = await Log.create({
      choreId: chore.id,
      userId,
      quantity: 2,
      isWholeHome,
    })
    await LogRoom.bulkCreate(inRooms.map((room) => ({ logId: id, roomId: room.id })))
  }
  await log(paper, [rooms[0]])
  await log(toilet, [])
  await log(vacuum, rooms, true)
  await log(vacuum, rooms.slice(0, 3))
  const logsNow = async () =>
    (await Log.findAll({ include: ['places'], order: ['id'] })).map((row) => row.toJSON())
  const [before, logsBefore, choresBefore] = [
    await pointsOfLogs(start, householdId),
    await logsNow(),
    (await Chore.findAll()).map((row) => row.toJSON()),
  ]

  await forget(database, [KINDS])
  expect(await migrate()).toEqual([KINDS, NEW_NAMES])

  const after = await Room.findAll({ order: ['position'] })
  expect(after.map(({ name, kind }) => [name, kind])).toEqual(
    kinds.map(([name, , kind]) => [name, kind]),
  )
  expect(Object.keys(before)).toHaveLength(4)
  expect(await pointsOfLogs(start, householdId)).toEqual(before)
  expect(await logsNow()).toEqual(logsBefore)
  expect((await Chore.findAll()).map((row) => row.toJSON())).toEqual(choresBefore)
})

test('the floors of a home that exists all stay in sight, with their rooms and logs', async () => {
  const database = await newDatabase('floors')
  const start = startOn(database)
  const { migrate, LogRoom, Floor, Household, Room, Chore, Log, User } = start
  await migrate()
  const { id: householdId } = await Household.create({ name: 'Home', inviteCode: 'home' })
  const person = { username: 'nora', email: 'nora@test.com', passwordHash: 'x', householdId }
  const { id: userId } = await User.create(person)
  const chore = await Chore.create({
    name: 'Vacuum',
    basePoints: 1,
    roomScope: 'home',
    householdId,
  })
  const { id: logId } = await Log.create({ choreId: chore.id, userId })
  for (const [position, name] of ['Downstairs', 'Upstairs'].entries()) {
    const floor = await Floor.create({ name, position, householdId })
    const room = await Room.create({ name: 'Bathroom', position, householdId, floorId: floor.id })
    await LogRoom.create({ logId, roomId: room.id })
  }
  // A room that was taken out with its floor, from before a floor could be hidden.
  await Room.create({ name: 'Loft', position: 2, householdId, isActive: false })
  const rowsNow = async () => {
    const tables = await Promise.all(
      [Floor, Room, LogRoom].map((model) => model.findAll({ raw: true })),
    )
    return tables.flat()
  }
  const before = await rowsNow()
  expect(before).toHaveLength(7)
  await server.query(`ALTER TABLE ${database}.floors DROP COLUMN isActive`)
  await forget(database, [HIDDEN_FLOORS])

  expect(await migrate()).toEqual([HIDDEN_FLOORS, NEW_NAMES])

  expect(await rowsNow()).toEqual(before)
  expect(await Floor.count({ where: { isActive: true } })).toBe(2)
})

// Every row of every table, and the names of the columns and the indexes.
async function contentOf(database) {
  const [columns] = await server.query(
    `SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME, COLUMN_NAME`,
    [database],
  )
  const [indexes] = await server.query(
    `SELECT TABLE_NAME, INDEX_NAME, COLUMN_NAME FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX`,
    [database],
  )
  const rows = {}
  for (const table of new Set(columns.map((column) => column.TABLE_NAME))) {
    rows[table] = (await server.query(`SELECT * FROM ${database}.\`${table}\``))[0]
  }
  return { columns, indexes, rows }
}

// A home with a row in every table, as a person fills it.
async function fillHome({ Household, User, Category, Chore, ...models }) {
  const { ChoreOption, Log, Floor, Room, LogRoom, DayOff } = models
  const { id: householdId } = await Household.create({ name: 'Home', inviteCode: 'BCDFGHJK' })
  const person = { username: 'Nora', email: 'nora@test.com', passwordHash: 'x', householdId }
  const { id: userId } = await User.create(person)
  const { id: categoryId } = await Category.create({ name: 'Meals', householdId })
  const { id: floorId } = await Floor.create({ name: 'Downstairs', position: 0, householdId })
  const place = { position: 0, floorId, householdId }
  const { id: roomId } = await Room.create({ name: 'Kitchen', kind: 'kitchen', ...place })
  const { id: choreId } = await Chore.create({
    name: 'Make dinner',
    basePoints: 2,
    requiresNote: true,
    hasOptions: true,
    requestId: 'first-chore',
    categoryId,
    householdId,
    createdByUserId: userId,
  })
  const option = await ChoreOption.create({ label: 'Pasta', points: 3, choreId })
  const { id: logId } = await Log.create({
    note: 'With cheese',
    doneAt: new Date('2026-12-30T17:00:00Z'),
    requestId: 'first-log',
    selectedOptionId: option.id,
    choreId,
    userId,
  })
  await LogRoom.create({ logId, roomId })
  await DayOff.create({ firstDay: '2026-12-24', lastDay: '2026-12-26', householdId, userId })
  return { householdId, choreId, roomId }
}

test('the new names keep every row, and the links between the tables still work', async () => {
  const database = await newDatabase('names')
  const start = startOn(database)
  await start.migrate()
  const { householdId, choreId, roomId } = await fillHome(start)
  const before = await contentOf(database)
  await forget(database, [])
  const old = await contentOf(database)
  expect(Object.keys(old.rows)).toContain('task_completions')
  expect(old.rows.task_completions).toMatchObject([{ comment: 'With cheese', taskId: choreId }])

  expect(await start.migrate()).toEqual([NEW_NAMES])

  expect(await contentOf(database)).toEqual(before)
  const names = [...before.columns, ...before.indexes].flatMap((part) => Object.values(part))
  expect(names.filter((name) => /group|task|completion|comment/i.test(name))).toEqual([])
  expect(await start.Log.findOne()).toMatchObject({
    note: 'With cheese',
    doneAt: new Date('2026-12-30T17:00:00Z'),
    choreId,
  })
  // A link to nothing is refused, and a delete takes along what belongs to it.
  await expect(start.LogRoom.create({ logId: 999999, roomId })).rejects.toThrow('foreign key')
  await expect(
    start.Chore.create({ name: 'Dust', basePoints: 1, householdId: 999999 }),
  ).rejects.toThrow('foreign key')
  await start.Household.destroy({ where: { id: householdId } })
  const counts = [start.Chore, start.ChoreOption, start.Log, start.LogRoom, start.DayOff]
  expect(await Promise.all(counts.map((model) => model.count()))).toEqual([0, 0, 0, 0, 0])
  expect(await start.User.findOne()).toMatchObject({ username: 'Nora', householdId: null })
})

test('the new names go on after a stop at any step', async () => {
  const database = await newDatabase('names_stopped')
  const start = startOn(database)
  await start.migrate()
  await fillHome(start)
  const before = await contentOf(database)
  // What a stop leaves: the names of the tables are new, and only some of the tables are done. With
  // left 0, only the record of the migration is missing.
  const tables = [OLD_KEY, ...OLD_NAMES.filter((step) => step.startsWith('ALTER'))]
  for (let left = 0; left <= tables.length; left += 1) {
    await giveOldNames(database, tables.slice(0, left))
    await server.query(`DELETE FROM ${database}.migrations WHERE name = ?`, [NEW_NAMES])

    expect(await start.migrate()).toEqual([NEW_NAMES])
    expect(await contentOf(database)).toEqual(before)
  }
})

test('two starts at the same moment run each migration once', async () => {
  const database = await newDatabase('both')

  const ran = await Promise.all([startOn(database).migrate(), startOn(database).migrate()])

  expect(ran.flat()).toEqual(ALL)
})

test('a migration that fails halfway says which one, and runs again at the next start', async () => {
  const database = await newDatabase('half')
  // The table of the households is made first. The users can't link to this one.
  await server.query(`CREATE TABLE ${database}.\`groups\` (id varchar(5) PRIMARY KEY)`)

  await expect(startOn(database).migrate()).rejects.toThrow(`Migration ${FIRST} (up) failed`)

  await server.query(`DROP TABLE ${database}.\`groups\``)
  expect(await startOn(database).migrate()).toEqual(ALL)
})

test('a table without a column of its model stops the start', async () => {
  const database = await newDatabase('behind')
  await startOn(database).migrate()
  await server.query(`ALTER TABLE ${database}.users DROP COLUMN color`)

  await expect(startOn(database).migrate()).rejects.toThrow('The table users has no column color')
})
