const bcrypt = require('bcryptjs')
const { app, request, as } = require('./helpers')
const { User } = require('../models')
const { generateToken } = require('../utils/token')

// The other test files run with the limits off. Jest gives each file its own
// copy of the app, so the limits here start at zero. The users are made in the
// database, not with register, so they don't use up the register limit.
process.env.RATE_LIMITS = 'on'

let counter = 0

async function userInDatabase() {
  counter += 1
  const user = await User.create({
    username: 'limits',
    email: `limits-${process.pid}-${Date.now()}-${counter}@test.com`,
    passwordHash: await bcrypt.hash('test1234', 10),
  })
  return { email: user.email, password: 'test1234', token: generateToken(user) }
}

const login = (email, password) => request(app).post('/api/auth/login').send({ email, password })

describe('rate limits', () => {
  const TOO_MANY = 'Too many wrong tries. Wait 15 minutes and try again.'

  test("after 10 wrong passwords, login for that email gets 429; right tries don't count", async () => {
    const user = await userInDatabase()

    for (let i = 0; i < 15; i++) {
      expect((await login(user.email, user.password)).status).toBe(200)
    }
    for (let i = 0; i < 10; i++) {
      expect((await login(user.email, 'wrong-pass')).status).toBe(401)
    }

    const blocked = await login(user.email, user.password)
    expect(blocked.status).toBe(429)
    expect(blocked.body.error).toBe(TOO_MANY)
    // The same email in capitals is the same account, so the same counter.
    expect((await login(user.email.toUpperCase(), user.password)).status).toBe(429)
  })

  // MySQL finds "limits" for "limìts" too. Each spelling would have 10 tries of its own.
  test('an email with other accents is no way around the limit', async () => {
    const user = await userInDatabase()
    const withAccent = user.email.replace('limits', 'limìts')

    expect((await login(withAccent, user.password)).status).toBe(401)
  })

  test("one person's wrong passwords don't lock out another person on the same address", async () => {
    const kid = await userInDatabase()
    const parent = await userInDatabase()

    for (let i = 0; i < 11; i++) {
      await login(kid.email, 'wrong-pass')
    }
    expect((await login(kid.email, kid.password)).status).toBe(429)

    expect((await login(parent.email, parent.password)).status).toBe(200)
  })

  test("wrong invite codes lock only that person's join", async () => {
    const kid = await userInDatabase()
    const parent = await userInDatabase()
    const join = (user) => as(user).post('/api/household/join').send({ inviteCode: 'ZZZZZZZZ' })

    for (let i = 0; i < 10; i++) {
      expect((await join(kid)).status).toBe(404)
    }
    const blocked = await join(kid)
    expect(blocked.status).toBe(429)
    expect(blocked.body.error).toBe(TOO_MANY)

    expect((await join(parent)).status).toBe(404)
    expect((await login(kid.email, kid.password)).status).toBe(200)
  })

  test('one address gets 429 after 10 wrong codes without a login, and can still join', async () => {
    const nameBehind = (code) => request(app).get(`/api/household/invite/${code}`)
    const owner = await userInDatabase()
    const created = await as(owner).post('/api/household').send({ name: 'Home' })
    const { inviteCode } = created.body.household

    for (let i = 0; i < 15; i++) {
      expect((await nameBehind(inviteCode)).status).toBe(200)
    }
    for (let i = 0; i < 10; i++) {
      expect((await nameBehind('ZZZZZZZZ')).status).toBe(404)
    }

    // Also the right code: a guess gets no answer any more.
    const blocked = await nameBehind(inviteCode)
    expect(blocked.status).toBe(429)
    expect(blocked.body.error).toBe(TOO_MANY)
    const join = await as(await userInDatabase())
      .post('/api/household/join')
      .send({ inviteCode })
    expect(join.status).toBe(200)
  })

  test("wrong current passwords lock only that person's password change", async () => {
    const kid = await userInDatabase()
    const parent = await userInDatabase()
    const changePassword = (user, currentPassword) =>
      as(user).patch('/api/auth/password').send({ currentPassword, newPassword: 'new-pass-123' })

    for (let i = 0; i < 10; i++) {
      expect((await changePassword(kid, 'wrong-pass')).status).toBe(400)
    }
    const blocked = await changePassword(kid, kid.password)
    expect(blocked.status).toBe(429)
    expect(blocked.body.error).toBe(TOO_MANY)

    const changeEmail = await as(kid)
      .patch('/api/auth/email')
      .send({ email: `new-${kid.email}`, currentPassword: kid.password })
    expect(changeEmail.status).toBe(200)
    expect((await changePassword(parent, parent.password)).status).toBe(200)
  })

  test('register gets 429 after 10 new accounts', async () => {
    const register = (i) =>
      request(app)
        .post('/api/auth/register')
        .send({
          username: 'limits',
          email: `signup-${process.pid}-${Date.now()}-${i}@test.com`,
          password: 'test1234',
        })

    for (let i = 0; i < 10; i++) {
      expect((await register(i)).status).toBe(201)
    }

    const blocked = await register(10)
    expect(blocked.status).toBe(429)
    expect(blocked.body.error).toBe('Too many new accounts. Wait 15 minutes and try again.')
  })

  describe('links for a forgotten password', () => {
    const askLink = (email, address = '127.0.0.1') =>
      request(app).post('/api/auth/forgot-password').set('X-Forwarded-For', address).send({ email })
    const made = () => {
      counter += 1
      return `reset-${process.pid}-${counter}@test.com`
    }

    // So a test can come from more than one address.
    beforeAll(() => app.set('trust proxy', 1))
    afterAll(() => app.set('trust proxy', 0))

    test('3 in an hour for one email, from any address, with an account or not', async () => {
      const { email: withAccount } = await userInDatabase()
      const withNone = made()

      for (const [i, email] of [withAccount, withNone].entries()) {
        for (let n = 1; n <= 3; n++) {
          expect((await askLink(email, `10.0.${i}.${n}`)).status).toBe(202)
        }
        const blocked = await askLink(` ${email.toUpperCase()}`, `10.0.${i}.4`)
        expect(blocked.status).toBe(429)
        expect(blocked.body.error).toMatch(/^Three links were asked for this email already\./)
      }
    })

    test('10 in an hour from one address, and over it, it uses up no mail of someone else', async () => {
      const victim = made()
      for (let n = 0; n < 10; n++) {
        expect((await askLink(made(), '10.1.0.1')).status).toBe(202)
      }

      for (let n = 0; n < 3; n++) {
        const blocked = await askLink(victim, '10.1.0.1')
        expect(blocked.status).toBe(429)
        expect(blocked.body.error).toBe('You asked for too many links. Wait an hour and try again.')
      }
      expect((await askLink(victim, '10.1.0.2')).status).toBe(202)
    })

    test('after 10 wrong links, one address gets 429', async () => {
      const tryLink = (path) =>
        request(app)
          .post(`/api/auth/${path}`)
          .set('X-Forwarded-For', '10.2.0.1')
          .send({ token: 'wrong', newPassword: 'new-pass-123' })

      for (let n = 0; n < 5; n++) {
        expect((await tryLink('reset-link')).status).toBe(410)
        expect((await tryLink('reset-password')).status).toBe(410)
      }
      expect((await tryLink('reset-password')).body.error).toBe(TOO_MANY)
    })
  })

  // Last in the file: it uses up the general limit, so later requests get 429.
  test('any route gets 429 after 300 requests in a minute', async () => {
    let status = 200
    let sent = 0
    let res
    while (status !== 429 && sent <= 300) {
      res = await request(app).get('/api/health')
      status = res.status
      sent += 1
    }

    expect(status).toBe(429)
    expect(res.body.error).toBe('Too many requests. Wait a minute and try again.')
  })
})
