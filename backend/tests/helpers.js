const { randomUUID } = require('crypto')
const request = require('supertest')
const app = require('../app')

// Registers a brand-new account that is in no household.
// Every test file makes its own users, so files don't affect each other.
async function newAccount(username = 'tester') {
  // Random, not from the clock: two test files can stop it at the same moment.
  const email = `${username}-${randomUUID()}@test.com`
  const password = 'test1234'

  const res = await request(app).post('/api/auth/register').send({ username, email, password })

  return {
    id: res.body.user.id,
    groupId: null,
    token: res.body.token,
    email,
    password,
  }
}

// A new account that has created its own household, so it is the owner.
async function newUser(username = 'tester') {
  const user = await newAccount(username)
  const res = await as(user)
    .post('/api/group')
    .send({ name: `${username}'s home`, timeZone: 'Europe/Oslo' })

  user.groupId = res.body.group.id
  user.inviteCode = res.body.group.inviteCode
  return user
}

// A request sent as that user: as(user).post("/api/tasks").send({ ... })
function as(user) {
  const withToken = (method) => (path) =>
    request(app)[method](path).set('Authorization', `Bearer ${user.token}`)

  return {
    get: withToken('get'),
    post: withToken('post'),
    patch: withToken('patch'),
    delete: withToken('delete'),
  }
}

// A second user who has joined the owner's household as a member.
async function newMemberOf(owner, username = 'member') {
  const member = await newAccount(username)
  await as(member).post('/api/group/join').send({ inviteCode: owner.inviteCode })
  member.groupId = owner.groupId
  return member
}

// Creates a task and returns it.
async function createTask(user, fields) {
  const res = await as(user).post('/api/tasks').send(fields)
  return res.body.task
}

// Logs a completion of the task. Returns the response.
function complete(user, task, body) {
  return as(user).post(`/api/tasks/${task.id}/complete`).send(body)
}

// Logs it on any day. A person can log at most 30 days back, so this makes a log like the older
// ones in a real household.
async function completeLongAgo(user, task, body) {
  process.env.OLD_LOGS = 'on'
  try {
    return await complete(user, task, body)
  } finally {
    delete process.env.OLD_LOGS
  }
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
  newAccount,
  newUser,
  newMemberOf,
  as,
  createTask,
  complete,
  completeLongAgo,
  fakeClock,
}
