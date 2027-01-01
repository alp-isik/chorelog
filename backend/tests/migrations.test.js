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

// The tables as they were before the migration OWN_ROOM.
async function dropOwnRoom(database) {
  const [[{ name }]] = await server.query(
    `SELECT CONSTRAINT_NAME AS name FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'tasks' AND COLUMN_NAME = 'roomId'
       AND REFERENCED_TABLE_NAME = 'rooms'`,
    [database],
  )
  await server.query(`ALTER TABLE ${database}.tasks DROP FOREIGN KEY ${name}`)
  await server.query(`ALTER TABLE ${database}.tasks DROP COLUMN roomId`)
  await server.query(`ALTER TABLE ${database}.task_completions DROP COLUMN isWholeHome`)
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
  await server.query(`DELETE FROM ${database}.migrations WHERE name IN (?)`, [stopped])

  expect(await startOn(database).migrate()).toEqual(stopped)
})

test('a database from before the migrations keeps its rows, and the first one counts as done', async () => {
  const database = await newDatabase('old')
  const { sequelize, migrate, Group, User } = startOn(database)
  await sequelize.sync({ alter: true })
  const now = await structureOf(database)
  // A later migration adds it.
  await server.query(`ALTER TABLE ${database}.\`groups\` DROP COLUMN trialEndsAt`)
  const fields = ['name', 'inviteCode', 'timeZone']
  const home = (name, inviteCode = null) =>
    Group.create({ name, inviteCode, timeZone: 'Europe/Oslo' }, { fields })
  const group = await home('Old home')
  const person = { username: 'Nora', email: 'nora@test.com', passwordHash: 'x', groupId: group.id }
  await User.create(person)
  // These too.
  await server.query(
    `ALTER TABLE ${database}.users DROP COLUMN resetTokenHash, DROP COLUMN resetEndsAt`,
  )
  await dropOwnRoom(database)
  await server.query(
    `ALTER TABLE ${database}.tasks
       DROP COLUMN roomScope, DROP COLUMN roomKind, DROP COLUMN roomPoints`,
  )

  expect(await migrate()).toEqual(ALL)

  expect(await structureOf(database)).toEqual(now)
  expect(await User.count({ where: { username: 'Nora', groupId: group.id } })).toBe(1)
  expect(await migrate()).toEqual([])
})

test('only the households that nobody is in and nobody can join go away, with their chores and logs', async () => {
  const database = await newDatabase('empty')
  const { migrate, Group, User, Task, TaskCompletion } = startOn(database)
  await migrate()
  const home = (name, inviteCode = null) => Group.create({ name, inviteCode })
  const person = (name, groupId, isActive = true) =>
    User.create({ username: name, email: `${name}@test.com`, passwordHash: 'x', groupId, isActive })
  const [empty, withPerson, withDeleted, withCode] = [
    await home('Empty'),
    await home('With a person'),
    await home('With a deleted person'),
    await home('With a code', 'BCDFGHJK'),
  ]
  const nora = await person('nora', withPerson.id)
  await person('elias', withDeleted.id, false)
  for (const { id } of [empty, withPerson, withDeleted, withCode]) {
    const task = await Task.create({ name: 'Dishes', basePoints: 1, groupId: id })
    await TaskCompletion.create({ taskId: task.id, userId: nora.id, comment: 'A note' })
  }

  await server.query(`DELETE FROM ${database}.migrations WHERE name = ?`, [REMOVE_EMPTY])
  expect(await migrate()).toEqual([REMOVE_EMPTY])

  const left = await Group.findAll({ order: ['id'] })
  expect(left.map(({ name }) => name)).toEqual([
    'With a person',
    'With a deleted person',
    'With a code',
  ])
  expect(await Task.count()).toBe(3)
  expect(await TaskCompletion.count()).toBe(3)
  expect(await User.count()).toBe(2)
})

// What a log is worth, for each log of a household: { log id: points }.
function pointsOfLogs(server, groupId) {
  let points
  jest.isolateModules(() => {
    points = { ...require('../services/points') }
  })
  return server.TaskCompletion.findAll({
    include: [
      { model: server.Task, as: 'task', where: { groupId } },
      { model: server.TaskOption, as: 'option' },
      { model: server.CompletionRoom, as: 'places' },
    ],
  }).then((logs) =>
    Object.fromEntries(
      logs.map(({ id, task, option, quantity, places }) => [
        id,
        points.calculatePoints(task, option, quantity, places.length),
      ]),
    ),
  )
}

test('the chores of a home that exists get their places, and no log gets other points', async () => {
  const database = await newDatabase('places')
  const start = startOn(database)
  const { migrate, Category, CompletionRoom, Group, Room, Task, TaskCompletion } = start
  const { TaskOption, User } = start
  await migrate()

  // A home of 3 rooms, or of none.
  async function fill(name, roomKinds) {
    const { id: groupId } = await Group.create({ name, inviteCode: name })
    const person = { username: name, email: `${name}@test.com`, passwordHash: 'x', groupId }
    const { id: userId } = await User.create(person)
    const rooms = []
    for (const [position, kind] of roomKinds.entries()) {
      rooms.push(await Room.create({ name: kind, kind, position, groupId }))
    }
    const category = async (label) => (await Category.create({ name: label, groupId })).id
    const [kitchen, bathroom, own] = [
      await category('KITCHEN'),
      await category('Bathroom'),
      await category('Dishes'),
    ]
    const chore = (label, categoryId, fields) =>
      Task.create({ name: label, categoryId, basePoints: 3, groupId, ...fields })
    const chores = {
      dinner: await chore('Make dinner', kitchen, { hasOptions: true, membersAddOptions: true }),
      groceries: await chore('Grocery shopping', kitchen),
      oldFloor: await chore('Old floor', kitchen, { roomPoints: 1 }),
      sink: await chore('Clean the sink', bathroom, { isActive: false }),
      dishes: await chore('Wash the dishes', own),
      vacuum: await chore('Vacuum', kitchen, { roomScope: 'home', roomPoints: 1 }),
      plants: await chore('Water the plants', null),
    }
    const pasta = await TaskOption.create({ taskId: chores.dinner.id, label: 'Pasta', points: 5 })
    const log = async (task, inRooms = [], fields = {}) => {
      const { id } = await TaskCompletion.create({ taskId: task.id, userId, ...fields })
      const places = inRooms.map((room) => ({ completionId: id, roomId: room.id }))
      await CompletionRoom.bulkCreate(places)
      return id
    }
    for (const task of Object.values(chores)) {
      await log(task, [], { quantity: 2 })
    }
    await log(chores.dinner, [], { selectedOptionId: pasta.id })
    const [first, second] = rooms
    const inAll = rooms.length > 0 ? await log(chores.vacuum, [first, second]) : null
    const inOne = rooms.length > 0 ? await log(chores.oldFloor, [first]) : null
    const withBalcony = rooms.length > 0 ? await log(chores.vacuum, rooms) : null
    return { groupId, chores, logs: { inAll, inOne, withBalcony } }
  }
  const homes = [await fill('with', ['kitchen', 'bathroom', 'balcony']), await fill('without', [])]
  const pointsNow = () => Promise.all(homes.map(({ groupId }) => pointsOfLogs(start, groupId)))
  const placesNow = ({ groupId }) =>
    Task.findAll({ where: { groupId }, order: ['id'], include: ['category'] }).then((tasks) =>
      tasks.map((task) => [task.name, task.roomScope, task.roomKind, task.category?.name ?? null]),
    )
  const before = await pointsNow()
  expect(Object.keys(before[0])).toHaveLength(11)
  await dropOwnRoom(database)
  await server.query(`DELETE FROM ${database}.migrations WHERE name IN (?)`, [[OWN_ROOM, PLACES]])

  expect(await migrate()).toEqual([OWN_ROOM, PLACES])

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
  const wholeHome = await TaskCompletion.findAll({ where: { isWholeHome: true } })
  expect(wholeHome.map(({ id }) => id)).toEqual([homes[0].logs.inAll])

  // After a stop right at the end, the next start runs both again.
  await server.query(`DELETE FROM ${database}.migrations WHERE name IN (?)`, [[OWN_ROOM, PLACES]])
  expect(await migrate()).toEqual([OWN_ROOM, PLACES])
  expect(await pointsNow()).toEqual(before)
  expect(await placesNow(homes[1])).toEqual(placesWithout)
  expect(await Category.count({ where: { name: 'Shopping' } })).toBe(2)
  expect(await migrate()).toEqual([])
})

test('a room with the name of a group gets its chores, and no log gets other points', async () => {
  const database = await newDatabase('own_rooms')
  const start = startOn(database)
  const { migrate, Category, Group, Room, Task, TaskCompletion, User } = start
  await migrate()

  const { id: groupId } = await Group.create({ name: 'Home', inviteCode: 'home' })
  const person = { username: 'nora', email: 'nora@test.com', passwordHash: 'x', groupId }
  const { id: userId } = await User.create(person)
  const room = (name, fields) => Room.create({ name, position: 0, groupId, ...fields })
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
  const chore = async (name, group, fields) => {
    const [{ id: categoryId }] = await Category.findOrCreate({ where: { name: group, groupId } })
    const task = await Task.create({ name, categoryId, basePoints: 3, groupId, ...fields })
    await TaskCompletion.create({ taskId: task.id, userId, quantity: 2 })
  }
  await chore('Cut grass', 'Garden')
  await chore('Archived', 'Garden', { isActive: false })
  await chore('In a room that is gone', 'Garden', { roomScope: 'room', roomId: oldGarden.id })
  await chore('In the shed', 'Garden', { roomScope: 'room', roomId: shed.id })
  await chore('Whole home', 'Garden', { roomScope: 'home', roomPoints: 1 })
  await chore('Other points', 'Garden', { roomPoints: 1 })
  await chore('Two rooms', 'Attic')
  await chore('A kind of room', 'Terrace')
  await chore('Another letter', 'Sauna')
  const before = await pointsOfLogs(start, groupId)

  await server.query(`DELETE FROM ${database}.migrations WHERE name = ?`, [IN_OWN_ROOMS])
  expect(await migrate()).toEqual([IN_OWN_ROOMS])

  const tasks = await Task.findAll({ order: ['id'] })
  expect(tasks.map(({ name, roomScope, roomId }) => [name, roomScope, roomId])).toEqual([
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
  expect(await pointsOfLogs(start, groupId)).toEqual(before)
})

test('the common laundry chores get their rooms in a home with rooms, and no log gets other points', async () => {
  const database = await newDatabase('laundry')
  const start = startOn(database)
  const { migrate, Category, Group, Room, Task, TaskCompletion, User } = start
  await migrate()

  const homeWith = async (name, rooms) => {
    const { id: groupId } = await Group.create({ name, inviteCode: name })
    const person = { username: name, email: `${name}@test.com`, passwordHash: 'x', groupId }
    const { id: userId } = await User.create(person)
    for (const room of rooms) {
      await Room.create({ ...room, position: 0, groupId })
    }
    const chore = async (choreName, group, fields) => {
      const [category] = group
        ? await Category.findOrCreate({ where: { name: group, groupId } })
        : [null]
      const place = { categoryId: category?.id ?? null, basePoints: 3, groupId }
      const task = await Task.create({ name: choreName, ...place, ...fields })
      await TaskCompletion.create({ taskId: task.id, userId, quantity: 2 })
    }
    return { groupId, chore }
  }
  const attic = { name: 'Attic', kind: null }
  const home = await homeWith('rooms', [attic])
  await home.chore('Start a wash', 'Laundry')
  await home.chore('Hang up the laundry', null, { isActive: false })
  await home.chore('Change the bed sheets', 'laundry', { roomPoints: 3 })
  await home.chore('Fold the laundry', 'Clothes')
  await home.chore('Fold the Laundry', 'Laundry')
  await home.chore('Fold the laundry', 'Laundry', { roomPoints: 1 })
  await home.chore('Start a wash', 'Laundry', { hasOptions: true })
  await home.chore('Start a wash', 'Laundry', { roomScope: 'home' })
  const noRooms = await homeWith('none', [])
  await noRooms.chore('Start a wash', 'Laundry')
  const pointsNow = () =>
    Promise.all([home, noRooms].map(({ groupId }) => pointsOfLogs(start, groupId)))
  const before = await pointsNow()

  await server.query(`DELETE FROM ${database}.migrations WHERE name = ?`, [LAUNDRY])
  expect(await migrate()).toEqual([LAUNDRY])

  const tasks = await Task.findAll({ order: ['id'] })
  expect(tasks.map(({ name, roomScope, roomKind }) => [name, roomScope, roomKind])).toEqual([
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
  const { migrate, Group, CompletionRoom, Room, Task, TaskCompletion, User } = start
  await migrate()

  const { id: groupId } = await Group.create({ name: 'Home', inviteCode: 'home' })
  const person = { username: 'nora', email: 'nora@test.com', passwordHash: 'x', groupId }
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
    rooms.push(await Room.create({ name, kind, position, groupId }))
  }
  const chore = (name, fields) => Task.create({ name, basePoints: 2, groupId, ...fields })
  const paper = await chore('Toilet paper', { roomScope: 'room', roomId: rooms[0].id })
  const toilet = await chore('Clean the toilet', { roomScope: 'kind', roomKind: 'bathroom' })
  const vacuum = await chore('Vacuum', { roomScope: 'home', roomPoints: 1 })
  const log = async (task, inRooms, isWholeHome = false) => {
    const { id } = await TaskCompletion.create({
      taskId: task.id,
      userId,
      quantity: 2,
      isWholeHome,
    })
    await CompletionRoom.bulkCreate(inRooms.map((room) => ({ completionId: id, roomId: room.id })))
  }
  await log(paper, [rooms[0]])
  await log(toilet, [])
  await log(vacuum, rooms, true)
  await log(vacuum, rooms.slice(0, 3))
  const logsNow = async () =>
    (await TaskCompletion.findAll({ include: ['places'], order: ['id'] })).map((row) =>
      row.toJSON(),
    )
  const [before, logsBefore, tasksBefore] = [
    await pointsOfLogs(start, groupId),
    await logsNow(),
    (await Task.findAll()).map((row) => row.toJSON()),
  ]

  await server.query(`DELETE FROM ${database}.migrations WHERE name = ?`, [KINDS])
  expect(await migrate()).toEqual([KINDS])

  const after = await Room.findAll({ order: ['position'] })
  expect(after.map(({ name, kind }) => [name, kind])).toEqual(
    kinds.map(([name, , kind]) => [name, kind]),
  )
  expect(Object.keys(before)).toHaveLength(4)
  expect(await pointsOfLogs(start, groupId)).toEqual(before)
  expect(await logsNow()).toEqual(logsBefore)
  expect((await Task.findAll()).map((row) => row.toJSON())).toEqual(tasksBefore)
})

test('the floors of a home that exists all stay in sight, with their rooms and logs', async () => {
  const database = await newDatabase('floors')
  const start = startOn(database)
  const { migrate, CompletionRoom, Floor, Group, Room, Task, TaskCompletion, User } = start
  await migrate()
  const { id: groupId } = await Group.create({ name: 'Home', inviteCode: 'home' })
  const person = { username: 'nora', email: 'nora@test.com', passwordHash: 'x', groupId }
  const { id: userId } = await User.create(person)
  const task = await Task.create({ name: 'Vacuum', basePoints: 1, roomScope: 'home', groupId })
  const { id: completionId } = await TaskCompletion.create({ taskId: task.id, userId })
  for (const [position, name] of ['Downstairs', 'Upstairs'].entries()) {
    const floor = await Floor.create({ name, position, groupId })
    const room = await Room.create({ name: 'Bathroom', position, groupId, floorId: floor.id })
    await CompletionRoom.create({ completionId, roomId: room.id })
  }
  // A room that was taken out with its floor, from before a floor could be hidden.
  await Room.create({ name: 'Loft', position: 2, groupId, isActive: false })
  const rowsNow = async () => {
    const tables = await Promise.all(
      [Floor, Room, CompletionRoom].map((model) => model.findAll({ raw: true })),
    )
    return tables.flat()
  }
  const before = await rowsNow()
  expect(before).toHaveLength(7)
  await server.query(`ALTER TABLE ${database}.floors DROP COLUMN isActive`)
  await server.query(`DELETE FROM ${database}.migrations WHERE name = ?`, [HIDDEN_FLOORS])

  expect(await migrate()).toEqual([HIDDEN_FLOORS])

  expect(await rowsNow()).toEqual(before)
  expect(await Floor.count({ where: { isActive: true } })).toBe(2)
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
