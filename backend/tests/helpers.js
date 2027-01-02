const { randomUUID } = require('node:crypto')
const http = require('node:http')
const supertest = require('supertest')
const app = require('../app')
const { sequelize, Household } = require('../models')

// One server for each test file, with connections that stay open. Else each request opens its own,
// and Windows keeps the port of a closed one for minutes: two test runs in a row used all of them up,
// and then requests failed with EADDRINUSE.
const server = http.createServer(app)
server.keepAliveTimeout = 0 // never closes one that the next request may just take
const connections = new http.Agent({ keepAlive: true })

beforeAll(() => new Promise((resolve) => server.listen(0, '127.0.0.1', resolve)))
afterAll(() => {
  connections.destroy()
  return new Promise((resolve) => server.close(resolve))
})

// A request to the app: request(app).post("/api/..."). A test may give another app, with its own server.
function request(target) {
  if (target !== app) {
    return supertest(target)
  }
  const send = (method) => (path) => supertest(server)[method](path).agent(connections)

  return {
    get: send('get'),
    post: send('post'),
    put: send('put'),
    patch: send('patch'),
    delete: send('delete'),
    options: send('options'),
  }
}

// The login that an answer gives, out of its cookie: { token }, for as(). Null when it gives none.
function loginOf(res) {
  const cookies = res.headers['set-cookie'] ?? []
  const token = cookies.join('\n').match(/^chorelog_login=([^;]+)/m)?.[1]
  return token ? { token } : null
}

// Registers a brand-new account that is in no household.
// Every test file makes its own users, so files don't affect each other.
async function newAccount(username = 'tester') {
  // Random, not from the clock: two test files can stop it at the same moment.
  const email = `${username}-${randomUUID()}@test.com`
  const password = 'test1234'

  const res = await request(app).post('/api/auth/register').send({ username, email, password })

  return {
    id: res.body.user.id,
    householdId: null,
    ...loginOf(res),
    email,
    password,
  }
}

// A new account that has created its own household, so it is the owner.
async function newUser(username = 'tester') {
  const user = await newAccount(username)
  const res = await as(user)
    .post('/api/household')
    .send({ name: `${username}'s home`, timeZone: 'Europe/Oslo' })

  user.householdId = res.body.household.id
  user.inviteCode = res.body.household.inviteCode
  return user
}

// A request sent as that user: as(user).post("/api/chores").send({ ... })
function as(user) {
  const withLogin = (method) => (path) =>
    request(app)[method](path).set('Cookie', `chorelog_login=${user.token}`)

  return {
    get: withLogin('get'),
    post: withLogin('post'),
    put: withLogin('put'),
    patch: withLogin('patch'),
    delete: withLogin('delete'),
  }
}

// A second user who has joined the owner's household as a member.
async function newMemberOf(owner, username = 'member') {
  const member = await newAccount(username)
  await as(member).post('/api/household/join').send({ inviteCode: owner.inviteCode })
  member.householdId = owner.householdId
  return member
}

// Creates a chore and returns it.
async function createChore(user, fields) {
  const res = await as(user).post('/api/chores').send(fields)
  return res.body.chore
}

// The place of a chore in the numbers, for one that belongs to no room and no category.
const IN_NO_ROOM = {
  sharesName: false,
  roomScope: 'none',
  roomKind: null,
  roomId: null,
  category: null,
}

// Logs the chore. Returns the response.
function logChore(user, chore, body) {
  return as(user).post(`/api/chores/${chore.id}/logs`).send(body)
}

// Logs it on any day. A person can log at most 30 days back, so this makes a log like the older
// ones in a real household.
async function logLongAgo(user, chore, body) {
  process.env.OLD_LOGS = 'on'
  try {
    return await logChore(user, chore, body)
  } finally {
    delete process.env.OLD_LOGS
  }
}

// Sends a request at the same moment as another change to the household: the request passes the
// login check, and waits for the household lock until change(transaction) is saved. Returns the
// answer of the request. send: a function, like () => as(user).delete(path).
async function sendDuring(householdId, change, send) {
  const transaction = await sequelize.transaction()
  await Household.findByPk(householdId, { lock: true, transaction })
  const answer = send().then((res) => res) // supertest sends only now
  await new Promise((resolve) => setTimeout(resolve, 300))
  await change(transaction)
  await transaction.commit()
  return answer
}

// Sets the clock to now (an ISO text), for the tests of a file part. Only the
// clock is fake: the database needs real timers. Call jest.useRealTimers() after.
function fakeClock(now) {
  jest.useFakeTimers({
    now: new Date(now),
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  })
}

module.exports = {
  app,
  request,
  loginOf,
  newAccount,
  newUser,
  newMemberOf,
  as,
  createChore,
  IN_NO_ROOM,
  logChore,
  logLongAgo,
  sendDuring,
  fakeClock,
}
