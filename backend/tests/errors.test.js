const { once } = require('node:events')
const { format } = require('node:util')
const { ConnectionRefusedError, DatabaseError, Sequelize } = require('sequelize')
const { app, request, newAccount, newUser, as, createTask, complete } = require('./helpers')
const { sequelize } = require('../models')

// Keeps what goes to the server log. Gives a function that reads it.
function readLog() {
  const lines = []
  jest.spyOn(console, 'error').mockImplementation((...args) => lines.push(format(...args)))
  return () => lines.join('\n')
}

describe('errors that come before a route', () => {
  test('an unknown address or method answers 404 in JSON', async () => {
    const user = await newUser()

    const unknown = await request(app).get('/api/nope')
    const wrongMethod = await request(app)
      .put('/api/tasks/1')
      .set('Cookie', `chorelog_login=${user.token}`)

    for (const res of [unknown, wrongMethod]) {
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('Route not found.')
    }
  })

  test('a body over 100 KB answers 413', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@test.com', password: 'b'.repeat(200000) })

    expect(res.status).toBe(413)
    expect(res.body.error).toBe('Request body is too large. The limit is 100 KB.')
  })

  test("a URL that can't be decoded answers 400", async () => {
    const user = await newUser()

    const res = await as(user).get('/api/tasks/%/completions')

    expect(res.status).toBe(400)
  })

  test('an id that is not a whole number is refused on every route with an id', async () => {
    const user = await newUser()

    const results = await Promise.all([
      as(user).patch('/api/categories/1abc').send({ name: 'x' }),
      as(user).delete('/api/completions/1abc'),
      as(user).patch('/api/group/members/1abc/role').send({ role: 'admin' }),
      as(user).get('/api/tasks/1abc/completions'),
      as(user).patch('/api/tasks/1/options/1abc').send({ label: 'x' }),
    ])

    for (const res of results) {
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('Invalid id.')
    }
  })
})

describe('when the database is down', () => {
  // Every query fails the way it does when MySQL can't be reached.
  function takeDatabaseDown() {
    return jest
      .spyOn(sequelize, 'query')
      .mockRejectedValue(new ConnectionRefusedError(new Error('connect ECONNREFUSED')))
  }

  afterEach(() => {
    jest.restoreAllMocks()
  })

  test('a request with a valid token answers 503, not 401', async () => {
    const user = await newUser()
    takeDatabaseDown()

    const res = await as(user).get('/api/tasks')

    expect(res.status).toBe(503)
    expect(res.body.error).toBe('The database is not available. Try again later.')
  })

  test('login answers 503, not 500', async () => {
    const user = await newUser()
    takeDatabaseDown()

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password })

    expect(res.status).toBe(503)
  })

  test('a connection that breaks in the middle of a query answers 503', async () => {
    const user = await newUser()

    // Closed by MySQL, reset by the network, or ended by MySQL as it shuts down.
    for (const code of ['PROTOCOL_CONNECTION_LOST', 'ECONNRESET', 'ER_SERVER_SHUTDOWN']) {
      const lost = new Error('The connection broke.')
      lost.code = code
      jest.spyOn(sequelize, 'query').mockRejectedValue(new DatabaseError(lost))

      const res = await as(user).get('/api/tasks')

      expect(res.status).toBe(503)
      jest.restoreAllMocks()
    }
  })

  test('a query on a connection that is closed already answers 503', async () => {
    const user = await newUser()
    const transaction = await sequelize.transaction()
    const { connection } = transaction
    const closed = once(connection.stream, 'close')
    await sequelize.query(`KILL ${connection.threadId}`)
    await closed
    const error = await sequelize.query('SELECT 1', { transaction }).catch((reason) => reason)
    await transaction.rollback().catch(() => {})
    expect(error.message).toContain('closed state')
    jest.spyOn(sequelize, 'query').mockRejectedValue(error)

    const res = await as(user).get('/api/tasks')

    expect(res.status).toBe(503)
  })

  // localhost can have two addresses. When both refuse, the error of Node has a code but no text.
  test('the server log says why, also for a database on localhost', async () => {
    const user = await newUser()
    const down = new Sequelize('db', 'user', '', {
      dialect: 'mysql',
      host: 'localhost',
      port: 1,
      logging: false,
    })
    const error = await down.authenticate().catch((reason) => reason)
    const log = readLog()
    jest.spyOn(sequelize, 'query').mockRejectedValue(error)

    const res = await as(user).get('/api/tasks')

    expect(res.status).toBe(503)
    expect(log()).toContain('ECONNREFUSED')
  })

  test('a bad token still answers 401', async () => {
    takeDatabaseDown()

    const res = await as({ token: 'not-a-real-token' }).get('/api/tasks')

    expect(res.status).toBe(401)
  })
})

describe('an error that nobody expected', () => {
  afterEach(() => jest.restoreAllMocks())

  // Each makes the query of a login fail in MySQL itself. The second error has the email in its text.
  test.each([
    ['a table that is not there', 'ER_NO_SUCH_TABLE', '`users`', '`no_such_table`'],
    ['a value that MySQL repeats', 'ER_WRONG_VALUE', '`email` =', '`createdAt` ='],
  ])(
    'answers 500, and neither the answer nor the server log has personal data: %s',
    async (_name, code, right, wrong) => {
      const query = sequelize.query.bind(sequelize)
      jest
        .spyOn(sequelize, 'query')
        .mockImplementation((sql, options) => query(sql.replaceAll(right, wrong), options))
      const log = readLog()

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'secret-person@test.com', password: 'test1234' })

      expect(res.status).toBe(500)
      expect(res.body).toEqual({ error: 'Something went wrong.' })
      expect(log()).toContain(code)
      expect(log()).not.toContain('secret-person')
    },
  )
})

describe('validation messages', () => {
  // The app shows these texts as they are, so they read like a sentence:
  // no "Validation error:" in front, no code names like basePoints, one
  // sentence per problem, and the app's words (chore, note, amount, time).
  test('read like a sentence', async () => {
    const owner = await newUser()
    const account = await newAccount()

    const email = await request(app)
      .post('/api/auth/register')
      .send({ username: 'alp', email: 'not-an-email', password: 'test1234' })
    const points = await as(owner).post('/api/tasks').send({ name: 'Points', basePoints: 'abc' })
    const priority = await as(owner)
      .post('/api/tasks')
      .send({ name: 'Priority', basePoints: 1, priority: 'urgent' })
    const timeZone = await as(account)
      .post('/api/group')
      .send({ name: 'Home', timeZone: 'Mars/Base' })

    expect(email.body.error).toBe('That is not a valid email.')
    expect(points.body.error).toBe('Points must be a whole number from 0 to 100.')
    expect(priority.body.error).toBe('Priority must be low, medium or high.')
    expect(timeZone.body.error).toBe('The time zone must be a name like Europe/Oslo.')
  })

  // A new trial sends only the time zone, so nothing but the rule of the column checks it.
  test('say what a time zone must be, also for none at all or a list of them', async () => {
    for (const timeZone of [null, ['Europe/Oslo']]) {
      const res = await request(app).post('/api/auth/trial').send({ timeZone })

      expect(res.status).toBe(400)
      expect(res.body.error).toBe('The time zone must be a name like Europe/Oslo.')
    }
  })

  test('say what is wrong with a value of the wrong type, in every form', async () => {
    const owner = await newUser()
    const send = (method, path, body) => as(owner)[method](path).send(body)
    const wrong = { toString: 1 }

    const answers = [
      await send('patch', '/api/auth/me', { username: wrong }),
      await send('patch', '/api/group', { name: wrong }),
      await send('post', '/api/categories', { name: wrong }),
      await send('post', '/api/tasks', { name: wrong, basePoints: 1 }),
      await send('post', '/api/tasks', { name: 'Dishes', basePoints: wrong }),
      await send('post', '/api/tasks', { name: 'Dishes', basePoints: 1, priority: wrong }),
      await send('post', '/api/tasks', { name: 'Dishes', basePoints: 1, description: ['a'] }),
    ]

    expect(answers.map((res) => [res.status, res.body.error])).toEqual([
      [400, 'Username must be text.'],
      [400, 'Household name must be text.'],
      [400, 'Category name must be text.'],
      [400, 'Chore name must be text.'],
      [400, 'Points must be a whole number from 0 to 100.'],
      [400, 'Priority must be low, medium or high.'],
      [400, 'The description must be text.'],
    ])
  })

  // A chore's name and points: tests/tasks.test.js.
  test("use the app's words when a chore is logged", async () => {
    const owner = await newUser()
    const noteChore = await createTask(owner, {
      name: 'Fix',
      basePoints: 1,
      requiresComment: true,
    })
    const optionChore = await createTask(owner, {
      name: 'Gym',
      hasOptions: true,
      options: [{ label: 'Push', points: 5 }],
    })
    const logWithNote = (body) => complete(owner, noteChore, { comment: 'Tap', ...body })

    const noNote = await complete(owner, noteChore, {})
    const notTextNote = await complete(owner, noteChore, { comment: 5 })
    const noOption = await complete(owner, optionChore, {})
    const zeroAmount = await logWithNote({ quantity: 0 })
    const future = await logWithNote({ completedAt: '2099-01-01T00:00:00Z' })
    const notATime = await logWithNote({ completedAt: 'banana' })

    expect(noNote.body.error).toBe('This chore needs a note.')
    expect(notTextNote.body.error).toBe('The note must be text.')
    expect(noOption.body.error).toBe('Pick which one you did.')
    expect(zeroAmount.body.error).toBe(
      'The amount must be a whole number from 1 to 10. For more, log it again.',
    )
    expect(future.body.error).toBe(
      "That time is ahead of the server's clock. Check the clock on your device.",
    )
    expect(notATime.body.error).toBe(
      'The time must be a real date and time with a time zone, like 2026-09-29T18:30:00Z.',
    )
  })
})
