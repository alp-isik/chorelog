const { spawn } = require('node:child_process')
const path = require('node:path')
const {
  app,
  request,
  loginOf,
  newAccount,
  newUser,
  as,
  createTask,
  complete,
} = require('./helpers')
const { Category, Group, Task, TaskCompletion, User } = require('../models')
const { MAX_TRIALS, deleteOldTrials } = require('../services/trial')

const DAY_MS = 24 * 60 * 60 * 1000

function startTrial(body = { timeZone: 'Europe/Oslo' }) {
  return request(app).post('/api/auth/trial').send(body)
}

// The visitor of a new trial: { id, groupId, token }.
async function newVisitor() {
  const res = await startTrial()
  return { ...res.body.user, ...loginOf(res) }
}

async function me(user) {
  return (await as(user).get('/api/auth/me')).body.user
}

function endTrial({ groupId }) {
  return Group.update({ trialEndsAt: new Date(Date.now() - 1000) }, { where: { id: groupId } })
}

async function peopleOf(user) {
  return (await as(user).get('/api/group')).body.group.members
}

describe('trying it without an account', () => {
  test('opens a household with invented people, chores, dishes and 5 weeks of logs, for a day', async () => {
    const res = await startTrial()
    const visitor = { ...res.body.user, ...loginOf(res) }

    expect(res.status).toBe(201)
    expect(res.body.user).toMatchObject({ username: 'Nora', role: 'owner' })
    // The login is only in the cookie.
    expect(JSON.stringify(res.body)).not.toContain(visitor.token)

    const { group } = await me(visitor)
    expect(group).toMatchObject({ name: 'The Treehouse', timeZone: 'Europe/Oslo' })
    const left = new Date(group.trialEndsAt) - Date.now()
    expect(left).toBeGreaterThan(DAY_MS - 60_000)
    expect(left).toBeLessThanOrEqual(DAY_MS + 1000)

    expect((await peopleOf(visitor)).map(({ username, color }) => [username, color])).toEqual([
      ['Nora', 'blue'],
      ['Elias', 'green'],
      ['Ida', 'yellow'],
    ])
    const { tasks } = (await as(visitor).get('/api/tasks')).body
    expect(tasks.map(({ name }) => name)).toEqual(
      expect.arrayContaining(['Feed the cats', 'Make dinner', 'Vacuum']),
    )
    const points = (await as(visitor).get('/api/group/points?period=all')).body.members
    expect(points).toHaveLength(3)
    expect(Math.min(...points.map((person) => person.points))).toBeGreaterThan(0)
    const dinner = tasks.find(({ name }) => name === 'Make dinner')
    const stats = (await as(visitor).get(`/api/stats/chores/${dinner.id}?period=all`)).body
    expect(JSON.stringify(stats)).toContain('Carbonara')
    const newest = (await as(visitor).get('/api/completions/page')).body.completions[0]
    expect(new Date(newest.completedAt).getTime()).toBeLessThanOrEqual(Date.now())
  })

  test('works like a household of your own: log, undo, a new chore, another role, a person who goes', async () => {
    const visitor = await newVisitor()
    const [, elias, ida] = await peopleOf(visitor)

    const task = await createTask(visitor, { name: 'Çiçekleri sula', basePoints: 2 })
    const log = await complete(visitor, task)
    const undo = await as(visitor).delete(`/api/completions/${log.body.completion.id}`)
    const role = await as(visitor)
      .patch(`/api/group/members/${elias.id}/role`)
      .send({ role: 'admin' })
    const removed = await as(visitor).delete(`/api/group/members/${ida.id}`)
    const name = await as(visitor).patch('/api/auth/me').send({ username: 'Işık' })

    expect([log, undo, role, removed, name].map(({ status }) => status)).toEqual([
      201, 200, 200, 200, 200,
    ])
    expect(await peopleOf(visitor)).toHaveLength(2)
  })

  test('each visitor has their own', async () => {
    const [first, second] = [await newVisitor(), await newVisitor()]

    expect(first.groupId).not.toBe(second.groupId)
    const task = await createTask(first, { name: 'Only here', basePoints: 1 })
    expect((await complete(second, task)).status).toBe(404)
  })

  test('refuses a time zone that is not one, and takes UTC for none', async () => {
    const wrong = await startTrial({ timeZone: 'Mars/Base' })
    const none = await startTrial({})

    expect(wrong.status).toBe(400)
    expect(loginOf(wrong)).toBeNull()
    expect((await me(loginOf(none))).group.timeZone).toBe('UTC')
  })
})

describe('nobody gets in or out of a trial', () => {
  test('there is no invite code, also not after someone is removed', async () => {
    const visitor = await newVisitor()
    const code = async () => (await as(visitor).get('/api/group')).body.group.inviteCode

    const renew = await as(visitor).post('/api/group/invite-code')
    const [, elias] = await peopleOf(visitor)
    await as(visitor).delete(`/api/group/members/${elias.id}`)

    expect(renew.status).toBe(403)
    expect(renew.body.error).toBe('Not in a trial. Make an account for that.')
    expect(await code()).toBeNull()
  })

  test('the visitor can set no email or password, leave, or get into another household', async () => {
    const visitor = await newVisitor()
    const owner = await newUser()
    const [, elias] = await peopleOf(visitor)
    // As an admin, the visitor could leave a real household.
    await as(visitor).post(`/api/group/members/${elias.id}/make-owner`)
    const secrets = { currentPassword: `trial ${visitor.groupId}`, newPassword: 'test1234' }

    const answers = [
      await as(visitor)
        .patch('/api/auth/email')
        .send({ ...secrets, email: 'a@test.com' }),
      await as(visitor).patch('/api/auth/password').send(secrets),
      await as(visitor)
        .delete('/api/auth/me')
        .send({ ...secrets, deletesHousehold: true }),
      await as(visitor).post('/api/group/leave').send({ deletesHousehold: true }),
      await as(visitor).post('/api/group/join').send({ inviteCode: owner.inviteCode }),
      await as(visitor).post('/api/group').send({ name: 'Mine' }),
    ]

    expect(answers.map(({ status }) => status)).toEqual([403, 403, 403, 403, 400, 400])
    expect((await me(visitor)).groupId).toBe(visitor.groupId)
  })

  test('nobody can log in with its made-up email', async () => {
    const visitor = await newVisitor()
    const { email } = await me(visitor)

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email, password: `trial ${visitor.groupId}` })

    expect(email).toMatch(/@trial\.invalid$/)
    expect(res.status).toBe(401)
  })

  test('a real account is refused nothing of it', async () => {
    const user = await newAccount()

    const res = await as(user)
      .patch('/api/auth/email')
      .send({ email: `new-${user.email}`, currentPassword: user.password })

    expect(res.status).toBe(200)
  })
})

describe('the end of a trial', () => {
  test('deletes it with its people and all they did, also one who was removed, and nothing else', async () => {
    const [over, running] = [await newVisitor(), await newVisitor()]
    const owner = await newUser()
    const people = await peopleOf(over)
    await as(over).delete(`/api/group/members/${people[2].id}`)
    const taskIds = (await Task.findAll({ where: { groupId: over.groupId } })).map(({ id }) => id)
    expect(await TaskCompletion.count({ where: { taskId: taskIds } })).toBeGreaterThan(100)
    await endTrial(over)

    await deleteOldTrials()

    expect(await Group.count({ where: { id: over.groupId } })).toBe(0)
    expect(await Category.count({ where: { groupId: over.groupId } })).toBe(0)
    expect(await Task.count({ where: { id: taskIds } })).toBe(0)
    expect(await TaskCompletion.count({ where: { taskId: taskIds } })).toBe(0)
    expect(await User.count({ where: { id: people.map(({ id }) => id) } })).toBe(0)
    expect((await as(over).get('/api/tasks')).status).toBe(401)
    expect(await peopleOf(running)).toHaveLength(3)
    expect((await me(owner)).groupId).toBe(owner.groupId)
  })

  test('at the moment of a log gives no error of the server', async () => {
    for (let round = 0; round < 15; round += 1) {
      const visitor = await newVisitor()
      const task = await Task.findOne({ where: { groupId: visitor.groupId, hasOptions: false } })
      await endTrial(visitor)

      const [, ...answers] = await Promise.all([
        deleteOldTrials(),
        complete(visitor, task),
        as(visitor).get('/api/group'),
        as(visitor).get('/api/group/points'),
        as(visitor).post('/api/tasks').send({ name: 'Late', basePoints: 1 }),
        as(visitor).patch('/api/auth/me').send({ username: 'Late' }),
      ])

      for (const { status, body } of answers) {
        expect({ body, isServerError: status >= 500 }).toEqual({ body, isServerError: false })
      }
      expect(await Group.count({ where: { id: visitor.groupId } })).toBe(0)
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
        isGone = (await Group.count({ where: { id: visitor.groupId } })) === 0
      }
      expect(isGone).toBe(true)
    } finally {
      server.kill()
    }
  }, 20_000)
})

describe('the limits', () => {
  test(`at most ${MAX_TRIALS} trials exist at the same time`, async () => {
    const name = 'For the limit'
    const trialEndsAt = new Date(Date.now() + DAY_MS)
    await Group.bulkCreate(Array.from({ length: MAX_TRIALS }, () => ({ name, trialEndsAt })))

    const full = await startTrial()
    // By id: a delete by name locks every household, and the tests in the other files deadlock.
    const extra = await Group.findAll({ where: { name }, attributes: ['id'] })
    await Promise.all(extra.map((group) => group.destroy()))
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
