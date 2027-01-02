const { spawn } = require('node:child_process')
const { randomUUID } = require('node:crypto')
const path = require('node:path')
const jwt = require('jsonwebtoken')
const {
  app,
  request,
  loginOf,
  newAccount,
  newUser,
  newMemberOf,
  as,
  createChore,
  logChore,
  sendDuring,
  fakeClock,
} = require('./helpers')
const { Category, Chore, Household, Log, User } = require('../models')
const { MAX_TRIALS, deleteOldTrials } = require('../services/trial')

const DAY_MS = 24 * 60 * 60 * 1000

function startTrial(body = { timeZone: 'Europe/Oslo' }) {
  return request(app).post('/api/auth/trial').send(body)
}

// The visitor of a new trial: { id, householdId, token }.
async function newVisitor() {
  const res = await startTrial()
  return { ...res.body.user, ...loginOf(res) }
}

async function me(user) {
  return (await as(user).get('/api/auth/me')).body.user
}

function endTrial({ householdId }) {
  return Household.update(
    { trialEndsAt: new Date(Date.now() - 1000) },
    { where: { id: householdId } },
  )
}

async function peopleOf(user) {
  return (await as(user).get('/api/household')).body.household.members
}

describe('trying it without an account', () => {
  test('opens a household with invented people, chores, dishes and 5 weeks of logs, for a day', async () => {
    const res = await startTrial()
    const visitor = { ...res.body.user, ...loginOf(res) }

    expect(res.status).toBe(201)
    expect(res.body.user).toMatchObject({ username: 'Nora', role: 'owner' })
    // The login is only in the cookie.
    expect(JSON.stringify(res.body)).not.toContain(visitor.token)

    const { household } = await me(visitor)
    expect(household).toMatchObject({ name: 'The Treehouse', timeZone: 'Europe/Oslo' })
    const left = new Date(household.trialEndsAt) - Date.now()
    expect(left).toBeGreaterThan(DAY_MS - 60_000)
    expect(left).toBeLessThanOrEqual(DAY_MS + 1000)

    expect((await peopleOf(visitor)).map(({ username, color }) => [username, color])).toEqual([
      ['Nora', 'blue'],
      ['Elias', 'green'],
      ['Ida', 'yellow'],
    ])
    const { chores } = (await as(visitor).get('/api/chores')).body
    expect(chores.map(({ name }) => name)).toEqual(
      expect.arrayContaining(['Feed the cats', 'Make dinner', 'Vacuum']),
    )
    const points = (await as(visitor).get('/api/household/points?period=all')).body.members
    expect(points).toHaveLength(3)
    expect(Math.min(...points.map((person) => person.points))).toBeGreaterThan(0)
    const dinner = chores.find(({ name }) => name === 'Make dinner')
    const stats = (await as(visitor).get(`/api/stats/chores/${dinner.id}?period=all`)).body
    expect(JSON.stringify(stats)).toContain('Carbonara')
    const newest = (await as(visitor).get('/api/logs/page')).body.logs[0]
    expect(new Date(newest.doneAt).getTime()).toBeLessThanOrEqual(Date.now())
  })

  // The app opens on the points of this month.
  test.each([
    ['a minute after midnight on the 1st', '2027-03-01T00:01:00+01:00'],
    ['at noon on the 1st', '2027-03-01T12:00:00+01:00'],
    ['a minute after midnight on the 2nd', '2027-03-02T00:01:00+01:00'],
  ])('shows a race in the points of this month %s', async (_, now) => {
    fakeClock(now)
    try {
      const visitor = await newVisitor()
      const { members } = (await as(visitor).get('/api/household/points?period=month')).body
      const newest = (await as(visitor).get('/api/logs/page')).body.logs[0]

      expect(members).toHaveLength(3)
      expect(Math.min(...members.map(({ points }) => points))).toBeGreaterThan(0)
      expect(new Date(newest.doneAt).getTime()).toBeLessThanOrEqual(Date.parse(now))
    } finally {
      jest.useRealTimers()
    }
  })

  test('has rooms on two floors, and logs for the whole home, for one floor and for one room', async () => {
    const visitor = await newVisitor()

    const { floors, rooms } = (await as(visitor).get('/api/rooms')).body
    expect(floors.map(({ name }) => name)).toEqual(['Downstairs', 'Upstairs'])
    expect(rooms).toHaveLength(8)

    const { chores } = (await as(visitor).get('/api/chores')).body
    const logsOf = async (name) => {
      const chore = chores.find((other) => other.name === name)
      return (await as(visitor).get(`/api/chores/${chore.id}/logs`)).body.logs
    }
    const roomCounts = (logs) => [...new Set(logs.map((log) => log.rooms.length))].sort()
    const vacuums = await logsOf('Vacuum')
    expect(roomCounts(vacuums)).toEqual([3, 4, 7])
    for (const { rooms, pointsEarned, isWholeHome } of vacuums) {
      expect(pointsEarned).toBe(rooms.length)
      expect(isWholeHome).toBe(rooms.length === 7)
    }
    expect(roomCounts(await logsOf('Wipe the surfaces'))).toEqual([4, 7])
    expect(roomCounts(await logsOf('Clean the toilet'))).toEqual([1])
    expect(roomCounts(await logsOf('Clean the sink and mirror'))).toEqual([1])
    // The bed of the grown-ups and the one of the child.
    expect(roomCounts(await logsOf('Make the bed'))).toEqual([2])
    for (const name of ['Clean the fridge', 'Clean the oven', 'Clean the windows']) {
      expect((await logsOf(name)).length).toBeGreaterThan(0)
    }
    expect(roomCounts(await logsOf('Make dinner'))).toEqual([1])
    expect(roomCounts(await logsOf('Grocery shopping'))).toEqual([0])
  })

  test('works like a household of your own: log, undo, a new chore, another role, a person who goes', async () => {
    const visitor = await newVisitor()
    const [, elias, ida] = await peopleOf(visitor)

    const chore = await createChore(visitor, { name: 'Çiçekleri sula', basePoints: 2 })
    const log = await logChore(visitor, chore)
    const undo = await as(visitor).delete(`/api/logs/${log.body.log.id}`)
    const role = await as(visitor)
      .patch(`/api/household/members/${elias.id}/role`)
      .send({ role: 'admin' })
    const removed = await as(visitor).delete(`/api/household/members/${ida.id}`)
    const name = await as(visitor).patch('/api/auth/me').send({ username: 'Işık' })

    expect([log, undo, role, removed, name].map(({ status }) => status)).toEqual([
      201, 200, 200, 200, 200,
    ])
    expect(await peopleOf(visitor)).toHaveLength(2)
  })

  test('each visitor has their own', async () => {
    const [first, second] = [await newVisitor(), await newVisitor()]

    expect(first.householdId).not.toBe(second.householdId)
    const chore = await createChore(first, { name: 'Only here', basePoints: 1 })
    expect((await logChore(second, chore)).status).toBe(404)
  })

  test('refuses a time zone that is not one, and takes UTC for none', async () => {
    const wrong = await startTrial({ timeZone: 'Mars/Base' })
    const none = await startTrial({})

    expect(wrong.status).toBe(400)
    expect(loginOf(wrong)).toBeNull()
    expect((await me(loginOf(none))).household.timeZone).toBe('UTC')
  })
})

describe('nobody gets in or out of a trial', () => {
  test('there is no invite code, also not after someone is removed', async () => {
    const visitor = await newVisitor()
    const code = async () => (await as(visitor).get('/api/household')).body.household.inviteCode

    const renew = await as(visitor).post('/api/household/invite-code')
    const [, elias] = await peopleOf(visitor)
    await as(visitor).delete(`/api/household/members/${elias.id}`)

    expect(renew.status).toBe(403)
    expect(renew.body.error).toBe('Not in a trial. Make an account for that.')
    expect(await code()).toBeNull()
  })

  test('the visitor can set no email or password, leave, or get into another household', async () => {
    const visitor = await newVisitor()
    const owner = await newUser()
    const [, elias] = await peopleOf(visitor)
    // As an admin, the visitor could leave a real household.
    await as(visitor).post(`/api/household/members/${elias.id}/make-owner`)
    const secrets = { currentPassword: `trial ${visitor.householdId}`, newPassword: 'test1234' }

    const answers = [
      await as(visitor)
        .patch('/api/auth/email')
        .send({ ...secrets, email: 'a@test.com' }),
      await as(visitor).patch('/api/auth/password').send(secrets),
      await as(visitor)
        .delete('/api/auth/me')
        .send({ ...secrets, deletesHousehold: true }),
      await as(visitor).post('/api/household/leave').send({ deletesHousehold: true }),
      await as(visitor).post('/api/household/join').send({ inviteCode: owner.inviteCode }),
      await as(visitor).post('/api/household').send({ name: 'Mine' }),
    ]

    expect(answers.map(({ status }) => status)).toEqual([403, 403, 403, 403, 400, 400])
    expect((await me(visitor)).householdId).toBe(visitor.householdId)
  })

  test('nobody can log in with its made-up email', async () => {
    const visitor = await newVisitor()
    const { email } = await me(visitor)

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email, password: `trial ${visitor.householdId}` })

    expect(email).toMatch(/@trial\.invalid$/)
    expect(res.status).toBe(401)
  })
})

describe('an account keeps the household', () => {
  const PASSWORD = 'my-pass-12'

  function newFields(fields) {
    return { username: 'Işık', email: `${randomUUID()}@test.com`, password: PASSWORD, ...fields }
  }

  function keep(visitor, fields) {
    return as(visitor).post('/api/auth/keep-trial').send(newFields(fields))
  }

  // As the app sends every log.
  function logFromApp(visitor, chore, body) {
    return logChore(visitor, chore, { ...body, requestId: randomUUID() })
  }

  function choresOf(user) {
    return Chore.findAll({ where: { householdId: user.householdId } })
  }

  async function logsOf(user) {
    const choreIds = (await choresOf(user)).map(({ id }) => id)
    return Log.findAll({ where: { choreId: choreIds } })
  }

  // Real people in a trial, and invented ones in a real household.
  async function countMixedUp() {
    const people = await User.scope('withPassword').findAll({
      include: [{ model: Household, as: 'household' }],
    })
    return people.filter(({ passwordHash, household }) => {
      return household && passwordHash.startsWith('trial ') !== (household.trialEndsAt !== null)
    }).length
  }

  test('it is theirs: their logs, the chores and their changes stay, everything invented goes', async () => {
    const visitor = await newVisitor()
    const [, elias, ida] = await peopleOf(visitor)
    const chore = await createChore(visitor, { name: 'Water the plants', basePoints: 2 })
    const vacuum = (await choresOf(visitor)).find(({ name }) => name === 'Vacuum')
    await as(visitor).patch(`/api/chores/${vacuum.id}`).send({ roomPoints: 2 })
    await as(visitor).patch('/api/household').send({ name: 'Flat 4B' })
    await logFromApp(visitor, chore, { quantity: 3 })
    await logFromApp(visitor, vacuum)
    await as(visitor).delete(`/api/household/members/${ida.id}`)
    const choresBefore = (await choresOf(visitor)).map(({ id }) => id)
    const { floors, rooms } = (await as(visitor).get('/api/rooms')).body
    const pickedRooms = rooms.map((room, index) =>
      index === 0 ? { ...room, picture: 'gym' } : room,
    )
    const withPicture = await as(visitor)
      .put('/api/rooms')
      .send({
        floors: floors.map((floor) => ({
          ...floor,
          rooms: pickedRooms.filter(({ floorId }) => floorId === floor.id),
        })),
      })
    const email = `${randomUUID()}@test.com`

    const res = await keep(visitor, { email })

    expect(res.status).toBe(200)
    expect(res.body.user).toEqual({
      id: visitor.id,
      username: 'Işık',
      role: 'owner',
      householdId: visitor.householdId,
    })
    const owner = { ...visitor, ...loginOf(res) }
    expect(JSON.stringify(res.body)).not.toContain(owner.token)
    expect(await me(owner)).toMatchObject({
      username: 'Işık',
      email,
      color: 'blue',
      household: { name: 'Flat 4B', trialEndsAt: null },
    })
    expect((await peopleOf(owner)).map(({ id }) => id)).toEqual([visitor.id])
    expect(await User.count({ where: { id: [elias.id, ida.id] } })).toBe(0)
    expect((await choresOf(owner)).map(({ id }) => id)).toEqual(choresBefore)
    expect(withPicture.body).toEqual({ floors, rooms: pickedRooms })
    expect((await as(owner).get('/api/rooms')).body).toEqual(withPicture.body)
    expect(await logsOf(owner)).toHaveLength(2)
    // 3 x 2 points, and the 2 that they gave to Vacuum for each of the 7 rooms of the whole home. Low
    // priority for the first, and the one of Vacuum as it was.
    const [person] = (await as(owner).get('/api/household/points?period=all')).body.members
    const weight = { low: 1, medium: 2, high: 3 }[vacuum.priority]
    expect(person.points).toBe(3 * 2 + 2 * 7 * weight)
  })

  test('the account works like any other: login, invite, leave, and the old login stops', async () => {
    const visitor = await newVisitor()
    const email = `${randomUUID()}@test.com`
    const owner = { ...visitor, ...loginOf(await keep(visitor, { email })) }

    expect((await as(visitor).get('/api/auth/me')).status).toBe(401)
    const login = await request(app).post('/api/auth/login').send({ email, password: PASSWORD })
    expect(login.body.user.id).toBe(visitor.id)
    const { inviteCode } = (await as(owner).get('/api/household')).body.household
    expect(inviteCode).toMatch(/^[A-Z0-9]{8}$/)
    const member = await newMemberOf({ householdId: visitor.householdId, inviteCode })
    expect((await me(member)).householdId).toBe(visitor.householdId)
    const handOver = await as(owner).post(`/api/household/members/${member.id}/make-owner`)
    expect(handOver.status).toBe(200)
    expect((await as(owner).post('/api/household/leave').send({})).status).toBe(200)
  })

  test('a log for all rooms at the same moment works too', async () => {
    const visitor = await newVisitor()
    const vacuum = (await choresOf(visitor)).find(({ name }) => name === 'Vacuum')
    let log
    Log.addHook('afterBulkDestroy', 'logAtTheSameMoment', async () => {
      log = logFromApp(visitor, vacuum).then((res) => res)
      await new Promise((resolve) => setTimeout(resolve, 300))
    })

    const res = await keep(visitor)
    Log.removeHook('afterBulkDestroy', 'logAtTheSameMoment')

    expect([res.status, (await log).status]).toEqual([200, 201])
    expect(await logsOf(visitor)).toHaveLength(1)
  })

  test('they are the owner, also when they had made an invented person the owner', async () => {
    const visitor = await newVisitor()
    const [, elias] = await peopleOf(visitor)
    const handOver = await as(visitor).post(`/api/household/members/${elias.id}/make-owner`)
    expect(handOver.status).toBe(200)

    const owner = loginOf(await keep(visitor))

    expect((await peopleOf(owner)).map(({ id, role }) => [id, role])).toEqual([
      [visitor.id, 'owner'],
    ])
  })

  test('refuses what "Make an account" refuses, and changes nothing', async () => {
    const visitor = await newVisitor()
    const taken = await newAccount()
    const logs = (await logsOf(visitor)).length
    const cases = [
      [{ email: taken.email.toUpperCase() }, 409, 'That email is already registered.'],
      [{ email: 'not an email' }, 400, 'That is not a valid email.'],
      [{ password: 'short' }, 400, 'The password needs at least 8 characters.'],
      [{ username: '' }, 400, 'Missing required fields.'],
      [{ email: ['a@test.com'] }, 400, 'Email and password must be text.'],
    ]

    for (const [fields, status, error] of cases) {
      const res = await keep(visitor, fields)
      expect([res.status, res.body.error]).toEqual([status, error])
      expect(loginOf(res)).toBeNull()
    }

    expect((await me(visitor)).household.trialEndsAt).not.toBeNull()
    expect(await peopleOf(visitor)).toHaveLength(3)
    expect(await logsOf(visitor)).toHaveLength(logs)
  })

  test('only in a trial: nobody else can use it', async () => {
    const [alone, owner] = [await newAccount(), await newUser()]
    const member = await newMemberOf(owner)

    for (const person of [alone, owner, member]) {
      const res = await keep(person)
      expect([res.status, res.body.error]).toEqual([403, 'Your household is not a trial.'])
    }
    expect((await request(app).post('/api/auth/keep-trial').send(newFields())).status).toBe(401)
    expect((await me(owner)).email).toBe(owner.email)
  })

  test('one made for another household is in none, and leaves the trial until its end', async () => {
    const visitor = await newVisitor()

    const refused = await as(visitor)
      .post('/api/auth/register')
      .send(newFields({ email: 'x' }))
    expect(refused.status).toBe(400)
    expect((await me(visitor)).household.trialEndsAt).not.toBeNull()

    const res = await as(visitor).post('/api/auth/register').send(newFields())
    expect(res.status).toBe(201)
    const account = await me(loginOf(res))
    expect(account).toMatchObject({ username: 'Işık', householdId: null })

    await endTrial(visitor)
    await deleteOldTrials()
    expect(await Household.findByPk(visitor.householdId)).toBeNull()
    expect((await me(loginOf(res))).id).toBe(account.id)
  })

  test('counts as a new account for the limit per address', async () => {
    const visitor = await newVisitor()
    process.env.RATE_LIMITS = 'on'
    try {
      for (let i = 0; i < 10; i += 1) {
        expect((await keep(visitor, { password: 'short' })).status).toBe(400)
      }
      expect((await keep(visitor)).status).toBe(429)
    } finally {
      process.env.RATE_LIMITS = 'off'
    }
  })

  test('twice at the same moment makes one account', async () => {
    const visitor = await newVisitor()
    const emails = [`${randomUUID()}@test.com`, `${randomUUID()}@test.com`]

    const answers = await Promise.all(emails.map((email) => keep(visitor, { email })))

    const statuses = answers.map(({ status }) => status)
    const winner = statuses.indexOf(200)
    expect(winner).not.toBe(-1)
    // 401 when the login check of the second one came after the first was saved.
    expect([401, 403]).toContain(statuses[1 - winner])
    expect((await me(loginOf(answers[winner]))).email).toBe(emails[winner])
  })

  test('the delete of old trials that looked just before leaves the new household alone', async () => {
    const visitor = await newVisitor()
    const [, ...invented] = await peopleOf(visitor)
    await logFromApp(visitor, await createChore(visitor, { name: 'Mine', basePoints: 1 }))
    await endTrial(visitor)

    // It has the trial on its list, and waits for the lock until the account is saved.
    await sendDuring(
      visitor.householdId,
      async (transaction) => {
        await User.update(
          { passwordHash: 'a real one', email: `${randomUUID()}@test.com` },
          { where: { id: visitor.id }, transaction },
        )
        const others = invented.map(({ id }) => id)
        await User.destroy({ where: { id: others }, transaction })
        await Household.update(
          { trialEndsAt: null },
          { where: { id: visitor.householdId }, transaction },
        )
      },
      () => deleteOldTrials(),
    )

    expect((await me(visitor)).household.trialEndsAt).toBeNull()
    expect((await logsOf(visitor)).filter(({ userId }) => userId === visitor.id)).not.toHaveLength(
      0,
    )
  })

  test('at the moment of the delete and of a log: all of it is theirs, or all of it is gone', async () => {
    for (let round = 0; round < 20; round += 1) {
      const visitor = await newVisitor()
      const chore = await createChore(visitor, { name: 'Mine', basePoints: 1 })
      expect((await logFromApp(visitor, chore)).status).toBe(201)
      await endTrial(visitor)

      // Each round a little later, as the hash of the password takes a while: first the delete
      // wins, then the account.
      const later = async (send) => {
        await new Promise((resolve) => setTimeout(resolve, round * 10))
        return send()
      }
      const [kept, log] = await Promise.all([
        keep(visitor),
        later(() => logFromApp(visitor, chore)),
        later(deleteOldTrials),
      ])

      for (const { status, body } of [kept, log]) {
        expect({ body, isServerError: status >= 500 }).toEqual({ body, isServerError: false })
      }
      const isKept = kept.status === 200
      expect([200, 401]).toContain(kept.status)
      expect(await User.count({ where: { id: visitor.id } })).toBe(isKept ? 1 : 0)
      expect(await Household.count({ where: { id: visitor.householdId } })).toBe(isKept ? 1 : 0)
      const logs = isKept ? 1 + (log.status === 201 ? 1 : 0) : 0
      expect(await Log.count({ where: { userId: visitor.id } })).toBe(logs)
      expect(await countMixedUp()).toBe(0)
      await deleteOldTrials()
      expect(await User.count({ where: { id: visitor.id } })).toBe(isKept ? 1 : 0)
    }
    // 20 rounds take longer than the usual 5 seconds on a slow computer.
  }, 60_000)
})

describe('the end of a trial', () => {
  test('deletes it with its people and all they did, also one who was removed, and nothing else', async () => {
    const [over, running] = [await newVisitor(), await newVisitor()]
    const owner = await newUser()
    const people = await peopleOf(over)
    await as(over).delete(`/api/household/members/${people[2].id}`)
    const choreIds = (await Chore.findAll({ where: { householdId: over.householdId } })).map(
      ({ id }) => id,
    )
    expect(await Log.count({ where: { choreId: choreIds } })).toBeGreaterThan(100)
    await endTrial(over)

    await deleteOldTrials()

    expect(await Household.count({ where: { id: over.householdId } })).toBe(0)
    expect(await Category.count({ where: { householdId: over.householdId } })).toBe(0)
    expect(await Chore.count({ where: { id: choreIds } })).toBe(0)
    expect(await Log.count({ where: { choreId: choreIds } })).toBe(0)
    expect(await User.count({ where: { id: people.map(({ id }) => id) } })).toBe(0)
    expect((await as(over).get('/api/chores')).status).toBe(401)
    expect(await peopleOf(running)).toHaveLength(3)
    expect((await me(owner)).householdId).toBe(owner.householdId)
  })

  test('at the moment of a log gives no error of the server', async () => {
    for (let round = 0; round < 15; round += 1) {
      const visitor = await newVisitor()
      const chore = await Chore.findOne({
        where: { householdId: visitor.householdId, hasOptions: false },
      })
      await endTrial(visitor)

      const [, ...answers] = await Promise.all([
        deleteOldTrials(),
        logChore(visitor, chore),
        as(visitor).get('/api/household'),
        as(visitor).get('/api/household/points'),
        as(visitor).post('/api/chores').send({ name: 'Late', basePoints: 1 }),
        as(visitor).patch('/api/auth/me').send({ username: 'Late' }),
      ])

      for (const { status, body } of answers) {
        expect({ body, isServerError: status >= 500 }).toEqual({ body, isServerError: false })
      }
      expect(await Household.count({ where: { id: visitor.householdId } })).toBe(0)
      expect(await User.count({ where: { id: visitor.id } })).toBe(0)
    }
  })

  test('comes also when the server was off at that time: the next start deletes it', async () => {
    const visitor = await newVisitor()
    await endTrial(visitor)

    const server = spawn(process.execPath, [path.join(__dirname, '../server.js')], {
      env: { ...process.env, PORT: '0', JWT_SECRET: 'a'.repeat(32) },
    })
    try {
      let isGone = false
      for (let tries = 0; tries < 100 && !isGone; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 100))
        isGone = (await Household.count({ where: { id: visitor.householdId } })) === 0
      }
      expect(isGone).toBe(true)
    } finally {
      server.kill()
    }
  }, 20_000)
})

describe('its login', () => {
  // The clock moves from the time of now: a trial in the past is deleted by other tests.
  const start = Date.now()
  const after = (ms) => fakeClock(start + ms)
  const askMe = (user) => as(user).get('/api/auth/me')

  beforeEach(() => after(0))
  afterEach(() => jest.useRealTimers())

  test('ends with the trial, also when its household is not deleted yet', async () => {
    const visitor = await newVisitor()

    after(DAY_MS - 60_000)
    expect((await askMe(visitor)).status).toBe(200)
    after(DAY_MS + 60_000)
    const res = await askMe(visitor)

    expect(res.status).toBe(401)
    expect(loginOf(res)).toBeNull()
    expect(await User.findByPk(visitor.id)).not.toBeNull()
  })

  test('is never renewed, also when a trial would be longer', async () => {
    const visitor = await newVisitor()
    const claims = jwt.decode(visitor.token)
    const longer = { ...claims, exp: claims.exp + (5 * DAY_MS) / 1000 }

    after(3 * DAY_MS)
    const res = await askMe({ token: jwt.sign(longer, process.env.JWT_SECRET) })

    expect(res.status).toBe(200)
    expect(loginOf(res)).toBeNull()
  })

  test('becomes a usual one when they keep the household', async () => {
    const visitor = await newVisitor()
    const email = `kept-${randomUUID()}@test.com`

    const kept = await as(visitor)
      .post('/api/auth/keep-trial')
      .send({ username: 'Nora', email, password: 'test1234' })
    after(50 * DAY_MS)
    const res = await askMe(loginOf(kept))

    expect(res.status).toBe(200)
    expect(loginOf(res)).not.toBeNull()
  })
})

describe('the limits', () => {
  test(`at most ${MAX_TRIALS} trials exist at the same time`, async () => {
    const name = 'For the limit'
    const trialEndsAt = new Date(Date.now() + DAY_MS)
    await Household.bulkCreate(Array.from({ length: MAX_TRIALS }, () => ({ name, trialEndsAt })))

    const full = await startTrial()
    // By id: a delete by name locks every household, and the tests in the other files deadlock.
    const extra = await Household.findAll({ where: { name }, attributes: ['id'] })
    await Promise.all(extra.map((household) => household.destroy()))
    const again = await startTrial()

    expect(full.status).toBe(503)
    expect(full.body.error).toBe('Too many people try ChoreLog now. Try again later.')
    expect(loginOf(full)).toBeNull()
    expect(again.status).toBe(201)
  })

  test('one address opens 10 in a day, and one that failed does not count', async () => {
    process.env.RATE_LIMITS = 'on'
    try {
      expect((await startTrial({ timeZone: 'Mars/Base' })).status).toBe(400)
      for (let i = 0; i < 10; i += 1) {
        expect((await startTrial()).status).toBe(201)
      }
      const blocked = await startTrial()
      expect(blocked.status).toBe(429)
      expect(blocked.body.error).toMatch(/^You opened 10 trials today/)
    } finally {
      process.env.RATE_LIMITS = 'off'
    }
  })
})
