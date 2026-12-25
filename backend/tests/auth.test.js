const {
  app,
  request,
  loginOf,
  newAccount,
  newUser,
  newMemberOf,
  as,
  createTask,
  complete,
} = require('./helpers')
const groupService = require('../services/group')
const { User, Group, TaskCompletion } = require('../models')

describe('register', () => {
  test('creates an account that is in no household yet', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        username: 'alp',
        email: `register-${Date.now()}@test.com`,
        password: 'test1234',
      })

    expect(res.status).toBe(201)
    expect((await as(loginOf(res)).get('/api/auth/me')).status).toBe(200)
    expect(res.body.user.groupId).toBe(null)
    expect(res.body.user.role).toBe(null)
  })

  test('never returns the password hash', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        username: 'alp',
        email: `hash-${Date.now()}@test.com`,
        password: 'test1234',
      })

    expect(JSON.stringify(res.body)).not.toContain('passwordHash')
  })

  test('rejects an email that is already registered', async () => {
    const user = await newUser()

    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'other', email: user.email, password: 'test1234' })

    expect(res.status).toBe(409)
    expect(res.body.error).toBe('That email is already registered.')
  })

  test('allows two users with the same username', async () => {
    const first = await newUser('sameName')
    const second = await newUser('sameName')

    expect(first.id).not.toBe(second.id)
  })

  test('rejects an invalid email', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'alp', email: 'not-an-email', password: 'test1234' })

    expect(res.status).toBe(400)
  })

  test('rejects missing fields', async () => {
    const res = await request(app).post('/api/auth/register').send({ username: 'alp' })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Missing required fields.')
  })

  test('rejects a request with no body', async () => {
    const res = await request(app).post('/api/auth/register')

    expect(res.status).toBe(400)
  })

  test('rejects a password that is not text', async () => {
    for (const password of [12345, { a: 1 }]) {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          username: 'alp',
          email: `type-${Date.now()}@test.com`,
          password,
        })

      expect(res.status).toBe(400)
      expect(res.body.error).toBe('Email and password must be text.')
    }
  })

  test('needs a password of at least 8 characters', async () => {
    const register = (password) =>
      request(app)
        .post('/api/auth/register')
        .send({
          username: 'alp',
          email: `short-${Date.now()}-${password.length}@test.com`,
          password,
        })

    const [seven, eight] = await Promise.all([register('1234567'), register('12345678')])

    expect(seven.status).toBe(400)
    expect(seven.body.error).toBe('The password needs at least 8 characters.')
    expect(eight.status).toBe(201)
  })
  test('refuses a password over 72 bytes, which bcrypt would cut', async () => {
    const register = (password) =>
      request(app)
        .post('/api/auth/register')
        .send({
          username: 'alp',
          email: `long-${Date.now()}-${password.length}@test.com`,
          password,
        })

    const [tooLong, longest] = await Promise.all([
      register('a'.repeat(73)),
      register('a'.repeat(72)),
    ])

    expect(tooLong.status).toBe(400)
    expect(tooLong.body.error).toBe(
      'The password is too long. The limit is 72 bytes, about 72 letters.',
    )
    expect(longest.status).toBe(201)
  })
})

describe('login', () => {
  test('works with the right password', async () => {
    const user = await newUser()

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password })

    expect(res.status).toBe(200)
    expect((await as(loginOf(res)).get('/api/auth/me')).status).toBe(200)
    expect(res.body.user.groupId).toBe(user.groupId)
    expect(JSON.stringify(res.body)).not.toContain('passwordHash')
  })

  test('rejects the wrong password', async () => {
    const user = await newUser()

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'wrong' })

    expect(res.status).toBe(401)
    expect(res.body.error).toBe('Invalid credentials.')
  })

  test('rejects an unknown email with the same message', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@test.com', password: 'test1234' })

    expect(res.status).toBe(401)
    expect(res.body.error).toBe('Invalid credentials.')
  })

  test('answers 400 for a body that is not valid JSON', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": broken')

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Request body is not valid JSON.')
  })

  test('email and password must be text', async () => {
    const user = await newUser()

    // An array or an object as email could try one password on several accounts.
    const bodies = [
      { email: [user.email], password: user.password },
      { email: { $ne: 'x' }, password: user.password },
      { email: user.email, password: 1234 },
      { email: user.email, password: { a: 1 } },
    ]
    for (const body of bodies) {
      const res = await request(app).post('/api/auth/login').send(body)

      expect(res.status).toBe(400)
      expect(res.body.error).toBe('Email and password must be text.')
    }
  })

  // A fast "no" for an unknown email would tell which emails have an account.
  test('takes as long for an unknown email as for a wrong password', async () => {
    const user = await newAccount()
    async function timeOf(email) {
      const start = performance.now()
      await login(email, 'wrong-pass-1')
      return performance.now() - start
    }

    // In turns, so a busy moment slows both.
    const wrongPassword = []
    const unknownEmail = []
    for (let run = 0; run < 9; run += 1) {
      wrongPassword.push(await timeOf(user.email))
      unknownEmail.push(await timeOf(`nobody-${Date.now()}-${run}@test.com`))
    }

    // Without a password check, an unknown email answers about 20 times faster.
    expect(median(unknownEmail)).toBeGreaterThan(median(wrongPassword) / 2)
    expect(median(unknownEmail)).toBeLessThan(median(wrongPassword) * 2)
  })
})

describe('me', () => {
  test('returns the logged-in user with their group', async () => {
    const user = await newUser('alp')

    const res = await as(user).get('/api/auth/me')

    expect(res.status).toBe(200)
    expect(res.body.user.username).toBe('alp')
    expect(res.body.user.group.id).toBe(user.groupId)
    expect(res.body.user).not.toHaveProperty('passwordHash')
  })

  test('needs a token', async () => {
    const res = await request(app).get('/api/auth/me')

    expect(res.status).toBe(401)
  })

  test('rejects a made-up token', async () => {
    const res = await as({ token: 'not-a-real-token' }).get('/api/auth/me')

    expect(res.status).toBe(401)
  })

  test('username can be changed', async () => {
    const user = await newUser()

    const res = await as(user).patch('/api/auth/me').send({ username: 'renamed' })

    expect(res.status).toBe(200)
    expect(res.body.user.username).toBe('renamed')
  })

  test('username must be text, and spaces around it go', async () => {
    const user = await newUser()
    const rename = (username) => as(user).patch('/api/auth/me').send({ username })

    const notText = await rename(true)
    const padded = await rename('  Sam  ')

    expect(notText.status).toBe(400)
    expect(notText.body.error).toBe('Username must be text.')
    expect(padded.body.user.username).toBe('Sam')
  })

  test('an object as username gets one message', async () => {
    const user = await newUser()

    const res = await as(user).patch('/api/auth/me').send({ username: {} })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Username must be text.')
  })

  test('a new name never comes back into an account deleted at the same moment', async () => {
    const user = await newAccount()
    let deleting
    User.addHook('beforeUpdate', 'deleteAtTheSameMoment', async () => {
      User.removeHook('beforeUpdate', 'deleteAtTheSameMoment')
      deleting = as(user)
        .delete('/api/auth/me')
        .send({ currentPassword: user.password })
        .then((res) => res)
      // Time for the delete to finish, if nothing holds it back.
      await new Promise((resolve) => setTimeout(resolve, 500))
    })

    await as(user).patch('/api/auth/me').send({ username: 'Real name' })
    const deleted = await deleting

    expect(deleted.status).toBe(204)
    expect((await User.findByPk(user.id)).username).toBe('Deleted member')
  })

  test("username can't be only spaces", async () => {
    const user = await newUser()

    const res = await as(user).patch('/api/auth/me').send({ username: '   ' })

    expect(res.status).toBe(400)
  })

  test("username can't be longer than 30 characters", async () => {
    const user = await newUser()

    const res = await as(user)
      .patch('/api/auth/me')
      .send({ username: 'a'.repeat(31) })

    expect(res.status).toBe(400)
  })
})

function login(email, password) {
  return request(app).post('/api/auth/login').send({ email, password })
}

// The middle value of an odd number of times: one slow run does not move it.
function median(times) {
  const sorted = [...times].sort((a, b) => a - b)
  return sorted[(sorted.length - 1) / 2]
}

describe('changing the password', () => {
  test('works with the current password, and only the new one logs in after', async () => {
    const user = await newUser()

    const res = await as(user)
      .patch('/api/auth/password')
      .send({ currentPassword: user.password, newPassword: 'new-pass-99' })

    expect(res.status).toBe(200)
    expect((await login(user.email, 'new-pass-99')).status).toBe(200)
    expect((await login(user.email, user.password)).status).toBe(401)
  })

  test('logs out the other phones, and this one stays logged in', async () => {
    const user = await newUser()
    const otherPhone = loginOf(await login(user.email, user.password))

    const res = await as(user)
      .patch('/api/auth/password')
      .send({ currentPassword: user.password, newPassword: 'new-pass-99' })

    expect(res.status).toBe(200)
    expect((await as(user).get('/api/auth/me')).status).toBe(401)
    expect((await as(otherPhone).get('/api/auth/me')).status).toBe(401)
    expect((await as(loginOf(res)).get('/api/auth/me')).status).toBe(200)
  })

  test('two changes at once: one works, the other finds the old password wrong', async () => {
    const user = await newUser()
    const otherPhone = loginOf(await login(user.email, user.password))

    const answers = await Promise.all([
      as(user)
        .patch('/api/auth/password')
        .send({ currentPassword: user.password, newPassword: 'new-pass-11' }),
      as(otherPhone)
        .patch('/api/auth/password')
        .send({ currentPassword: user.password, newPassword: 'new-pass-22' }),
    ])

    const done = answers.find((res) => res.status === 200)
    const refused = answers.find((res) => res.status === 400)
    expect(done).toBeDefined()
    expect(refused.body.error).toBe('Your current password is wrong.')
    // Only the new token works, and the new password is the one that was confirmed.
    expect((await as(loginOf(done)).get('/api/auth/me')).status).toBe(200)
    expect((await as(user).get('/api/auth/me')).status).toBe(401)
    expect((await as(otherPhone).get('/api/auth/me')).status).toBe(401)
    const newPassword = done === answers[0] ? 'new-pass-11' : 'new-pass-22'
    expect((await login(user.email, newPassword)).status).toBe(200)
  })

  test('a failed change keeps everyone logged in', async () => {
    const user = await newUser()

    await as(user)
      .patch('/api/auth/password')
      .send({ currentPassword: 'not-mine-1', newPassword: 'new-pass-99' })

    expect((await as(user).get('/api/auth/me')).status).toBe(200)
  })

  test('refuses a wrong current password with 400, and keeps the old one', async () => {
    const user = await newUser()

    const res = await as(user)
      .patch('/api/auth/password')
      .send({ currentPassword: 'not-mine-1', newPassword: 'new-pass-99' })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Your current password is wrong.')
    expect((await login(user.email, user.password)).status).toBe(200)
  })

  test('needs a new password of 8 characters to 72 bytes, and the current one', async () => {
    const user = await newUser()
    const change = (body) => as(user).patch('/api/auth/password').send(body)

    const results = await Promise.all([
      change({ currentPassword: user.password, newPassword: '1234567' }),
      change({ currentPassword: user.password, newPassword: 'a'.repeat(73) }),
      change({ currentPassword: user.password, newPassword: 12345678 }),
      change({ newPassword: 'new-pass-99' }),
      change({ currentPassword: [user.password], newPassword: 'new-pass-99' }),
    ])

    expect(results.map((r) => r.status)).toEqual([400, 400, 400, 400, 400])
    expect((await login(user.email, user.password)).status).toBe(200)
  })

  test('needs a token', async () => {
    const res = await request(app).patch('/api/auth/password').send({})

    expect(res.status).toBe(401)
  })
})

describe('logging out everywhere', () => {
  function logOutEverywhere(user) {
    return as(user).post('/api/auth/logout-everywhere')
  }

  test('ends every login of the account, this phone too, and a new login works', async () => {
    const user = await newUser()
    const otherPhone = loginOf(await login(user.email, user.password))

    const res = await logOutEverywhere(user)

    expect(res.status).toBe(204)
    expect((await as(user).get('/api/auth/me')).status).toBe(401)
    expect((await as(otherPhone).get('/api/auth/me')).status).toBe(401)
    const again = await login(user.email, user.password)
    expect(again.status).toBe(200)
    expect((await as(loginOf(again)).get('/api/auth/me')).status).toBe(200)
  })

  test("leaves other people's logins alone", async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)

    await logOutEverywhere(member)

    expect((await as(owner).get('/api/auth/me')).status).toBe(200)
  })

  test('needs a token that still works', async () => {
    const user = await newUser()

    const noToken = await request(app).post('/api/auth/logout-everywhere')
    await logOutEverywhere(user)
    const oldToken = await logOutEverywhere(user)

    expect(noToken.status).toBe(401)
    expect(oldToken.status).toBe(401)
  })
})

describe('changing the email', () => {
  test('works with the current password, and the new email logs in', async () => {
    const user = await newUser()
    const email = `moved-${Date.now()}@test.com`

    const res = await as(user)
      .patch('/api/auth/email')
      .send({ email: `  ${email} `, currentPassword: user.password })

    expect(res.status).toBe(200)
    expect(res.body.email).toBe(email)
    expect((await login(email, user.password)).status).toBe(200)
    expect((await login(user.email, user.password)).status).toBe(401)
  })

  test('refuses a wrong password, a bad email and an email someone has', async () => {
    const user = await newUser()
    const other = await newUser()
    const change = (body) => as(user).patch('/api/auth/email').send(body)

    const wrongPassword = await change({
      email: 'x-new@test.com',
      currentPassword: 'nope-nope',
    })
    const notAnEmail = await change({
      email: 'not an email',
      currentPassword: user.password,
    })
    const blank = await change({
      email: '   ',
      currentPassword: user.password,
    })
    const taken = await change({
      email: other.email,
      currentPassword: user.password,
    })

    expect(wrongPassword.status).toBe(400)
    expect(notAnEmail.status).toBe(400)
    expect(blank.status).toBe(400)
    expect(taken.status).toBe(409)
    expect(taken.body.error).toBe('That email is already registered.')
    expect((await as(user).get('/api/auth/me')).body.user.email).toBe(user.email)
  })

  // A hook on the model deletes the account at the moment the change takes
  // its lock: the delete got in first, after the token was checked.
  test('does nothing to an account deleted at the same moment', async () => {
    const user = await newUser()
    const deletedEmail = `deleted-${user.id}-0123456789abcdef0123456789abcdef@deleted.invalid`
    User.addHook('beforeFind', 'deleteAtTheSameMoment', async (options) => {
      if (!options.lock) {
        return
      }
      User.removeHook('beforeFind', 'deleteAtTheSameMoment')
      await User.update({ isActive: false, email: deletedEmail }, { where: { id: user.id } })
    })

    let res
    try {
      res = await as(user)
        .patch('/api/auth/email')
        .send({ email: `late-${Date.now()}@test.com`, currentPassword: user.password })
    } finally {
      User.removeHook('beforeFind', 'deleteAtTheSameMoment')
    }

    expect(res.status).toBe(401)
    expect((await User.findByPk(user.id)).email).toBe(deletedEmail)
  })
})

describe('deleting the account', () => {
  function deleteAccount(user, currentPassword) {
    return as(user).delete('/api/auth/me').send({ currentPassword, deletesHousehold: true })
  }

  test("a member's account is gone: no login, off the points list, the logs stay", async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)
    const task = await createTask(owner, { name: 'Dishes', basePoints: 2 })
    await complete(member, task)

    const res = await deleteAccount(member, member.password)

    expect(res.status).toBe(204)
    expect((await as(member).get('/api/auth/me')).status).toBe(401)
    expect((await login(member.email, member.password)).status).toBe(401)
    const points = await as(owner).get('/api/group/points?period=week')
    expect(points.body.members.map((m) => m.id)).not.toContain(member.id)
    const logs = await as(owner).get('/api/completions')
    expect(logs.body.completions.map((log) => log.user.id)).toContain(member.id)
  })

  test('the email becomes deleted-<id>-<random>@deleted.invalid, with a new random part each time', async () => {
    const first = await newAccount()
    const second = await newAccount()

    await deleteAccount(first, first.password)
    await deleteAccount(second, second.password)

    const emailOf = async (user) => (await User.findByPk(user.id)).email
    const form = (user) => new RegExp(`^deleted-${user.id}-([0-9a-f]{32})@deleted\\.invalid$`)
    const firstRandom = (await emailOf(first)).match(form(first))
    const secondRandom = (await emailOf(second)).match(form(second))
    expect(firstRandom).not.toBeNull()
    expect(secondRandom).not.toBeNull()
    expect(firstRandom[1]).not.toBe(secondRandom[1])
  })

  test('the name is no longer stored: the row says "Deleted member"', async () => {
    const user = await newAccount('real-name')

    const wrong = await deleteAccount(user, 'nope-nope')
    const nameAfterWrong = (await User.findByPk(user.id)).username
    const res = await deleteAccount(user, user.password)

    expect(wrong.status).toBe(400)
    expect(nameAfterWrong).toBe('real-name')
    expect(res.status).toBe(204)
    expect((await User.findByPk(user.id)).username).toBe('Deleted member')
  })

  // The random part is made at the delete, so nobody can take the address
  // first. An address of that domain is an address like any other.
  test('an address of the deleted domain can be registered, and blocks no delete', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)
    const withoutRandom = `deleted-${owner.id}@deleted.invalid`

    const registered = await request(app)
      .post('/api/auth/register')
      .send({ username: 'sneaky', email: withoutRandom, password: 'test1234' })
    const changed = await as(member)
      .patch('/api/auth/email')
      .send({ email: `deleted-${member.id}@deleted.invalid`, currentPassword: member.password })
    const memberDeleted = await deleteAccount(member, member.password)
    const ownerDeleted = await deleteAccount(owner, owner.password)

    expect(registered.status).toBe(201)
    expect(changed.status).toBe(200)
    expect(memberDeleted.status).toBe(204)
    expect(ownerDeleted.status).toBe(204)
  })

  test('an account in no household can be deleted', async () => {
    const user = await newAccount()

    const res = await deleteAccount(user, user.password)

    expect(res.status).toBe(204)
    expect((await login(user.email, user.password)).status).toBe(401)
  })

  test('the email is no longer stored, so the same person can register again', async () => {
    const user = await newAccount()

    await deleteAccount(user, user.password)
    const stored = await User.findOne({ where: { email: user.email } })
    const again = await request(app)
      .post('/api/auth/register')
      .send({ username: 'back', email: user.email, password: 'test1234' })

    expect(stored).toBeNull()
    expect(again.status).toBe(201)
    expect(again.body.user.id).not.toBe(user.id)
  })

  test('the last one in a household deletes it too, like a leave', async () => {
    const owner = await newUser()
    const task = await createTask(owner, { name: 'Dishes', basePoints: 1 })
    await complete(owner, task, { comment: 'A note' })
    const stranger = await newAccount()

    const wrong = await deleteAccount(owner, 'nope-nope')
    const logsAfterWrong = await TaskCompletion.count({ where: { taskId: task.id } })
    const res = await deleteAccount(owner, owner.password)
    const join = await as(stranger).post('/api/group/join').send({ inviteCode: owner.inviteCode })

    // The password is checked after the leave, and a wrong one takes the delete back.
    expect(wrong.status).toBe(400)
    expect(logsAfterWrong).toBe(1)
    expect(res.status).toBe(204)
    expect(join.status).toBe(404)
    expect(await Group.count({ where: { id: owner.groupId } })).toBe(0)
    expect(await TaskCompletion.count({ where: { taskId: task.id } })).toBe(0)
  })

  test('an owner with others must hand the household over first', async () => {
    const owner = await newUser()
    await newMemberOf(owner)

    const res = await deleteAccount(owner, owner.password)

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/Make another member the owner/)
    expect((await as(owner).get('/api/auth/me')).body.user.role).toBe('owner')
  })

  test('a wrong or missing password changes nothing, also not the household', async () => {
    const owner = await newUser()
    const member = await newMemberOf(owner)

    const wrong = await deleteAccount(member, 'nope-nope')
    const missing = await deleteAccount(member, undefined)

    expect(wrong.status).toBe(400)
    expect(missing.status).toBe(400)
    const me = await as(member).get('/api/auth/me')
    expect(me.status).toBe(200)
    expect(me.body.user).toMatchObject({ groupId: owner.groupId, role: 'member' })
  })

  // A create or join that passed the token check just before the delete
  // reaches the service after it. The service must refuse it.
  test('a create or join that comes after the delete is refused', async () => {
    const owner = await newUser()
    const user = await newAccount()
    await deleteAccount(user, user.password)

    const create = groupService.createGroup(user, { name: 'late-home' })
    const join = groupService.joinGroup(user, owner.inviteCode)

    await expect(create).rejects.toMatchObject({ status: 401 })
    await expect(join).rejects.toMatchObject({ status: 401 })
  })
})
