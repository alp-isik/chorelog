// A login goes on while the person uses the app, and still ends when it must. The one of a trial:
// trial.test.js.

const jwt = require('jsonwebtoken')
const { sequelize } = require('../models')
const { app, request, loginOf, newAccount, as, fakeClock } = require('./helpers')

const START = '2026-03-02T10:00:00Z'
const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const after = (ms) => fakeClock(new Date(START).getTime() + ms)
const me = (user) => as(user).get('/api/auth/me')

beforeEach(() => after(0))
afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

// The cookies of one browser. It takes an answer when the test says so: a slow one comes late.
function newBrowser({ token }) {
  const cookies = new Map([['chorelog_login', token]])
  const send = (method, path) =>
    request(app)
      [method](path)
      .set('Cookie', [...cookies].map(([name, value]) => `${name}=${value}`).join('; '))
  const take = (res) => {
    for (const cookie of res.headers['set-cookie'] ?? []) {
      const [, name, value] = cookie.match(/^([^=]+)=([^;]*)/)
      if (value === '') {
        cookies.delete(name)
      } else {
        cookies.set(name, value)
      }
    }
  }
  return { send, take, has: (name) => cookies.has(name) }
}

describe('a login of a person who uses the app', () => {
  test('goes on for as long as they use it', async () => {
    let user = await newAccount()

    // Every 50 days, for more than a year.
    for (let day = 50; day <= 400; day += 50) {
      after(day * DAY)
      const res = await me(user)
      expect(res.status).toBe(200)
      user = loginOf(res)
      expect(user).not.toBeNull()
    }
  })

  test('ends after 60 days without the app', async () => {
    const user = await newAccount()

    after(60 * DAY - MINUTE)
    expect((await me(user)).status).toBe(200)
    after(60 * DAY + MINUTE)
    expect((await me(user)).status).toBe(401)
  })

  test('gets a new cookie once a day, not with every answer', async () => {
    const user = await newAccount()

    after(DAY - MINUTE)
    expect(loginOf(await me(user))).toBeNull()
    after(DAY + MINUTE)
    const renewed = loginOf(await me(user))
    expect(renewed).not.toBeNull()
    expect(loginOf(await me(renewed))).toBeNull()
  })

  test('from before logins had an id goes on too', async () => {
    const { id } = await newAccount()
    const old = { token: jwt.sign({ id, ver: 0 }, process.env.JWT_SECRET, { expiresIn: '7d' }) }

    after(2 * DAY)
    const renewed = loginOf(await me(old))
    after(30 * DAY)
    expect((await me(renewed)).status).toBe(200)
    expect(jwt.decode(renewed.token).loginId).toEqual(expect.any(String))
  })
})

describe('an answer with a new cookie', () => {
  test('is not cached, and does not have the token in its text', async () => {
    const user = await newAccount()

    after(2 * DAY)
    const res = await me(user)

    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.text).not.toContain(loginOf(res).token)
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Strict/)
  })

  test('changes nothing in the database', async () => {
    const user = await newAccount()
    after(2 * DAY)
    const query = jest.spyOn(sequelize, 'query')

    expect(loginOf(await me(user))).not.toBeNull()

    const sent = query.mock.calls.map(([sql]) => sql.query ?? sql)
    expect(sent.length).toBeGreaterThan(0)
    for (const sql of sent) {
      expect(sql).toMatch(/^SELECT/)
    }
  })

  test('is not given to a login that is no good', async () => {
    after(2 * DAY)
    const res = await me({ token: 'made-up' })

    expect(res.status).toBe(401)
    expect(res.headers['set-cookie']).toBeUndefined()
  })
})

describe('a renewed login ends', () => {
  // The same login as two phones have it: one with its first cookie, one with a renewed one.
  async function renewedLogin() {
    const user = await newAccount()
    after(2 * DAY)
    return { user, renewed: loginOf(await me(user)) }
  }

  test('with "Log out everywhere", which gives no new cookie itself', async () => {
    const { user, renewed } = await renewedLogin()

    const res = await as(user).post('/api/auth/logout-everywhere')

    expect(res.status).toBe(204)
    expect(loginOf(res)).toBeNull()
    expect((await me(user)).status).toBe(401)
    expect((await me(renewed)).status).toBe(401)
  })

  test('with a new password: only the phone that changed it stays logged in', async () => {
    const { user, renewed } = await renewedLogin()

    const res = await as(user)
      .patch('/api/auth/password')
      .send({ currentPassword: user.password, newPassword: 'new-pass-99' })

    expect(res.headers['set-cookie']).toHaveLength(1)
    expect((await me(renewed)).status).toBe(401)
    expect((await me(loginOf(res))).status).toBe(200)
  })

  test('with the account', async () => {
    const { user, renewed } = await renewedLogin()

    const res = await as(user).delete('/api/auth/me').send({ currentPassword: user.password })

    expect(res.status).toBe(204)
    expect(loginOf(res)).toBeNull()
    expect((await me(renewed)).status).toBe(401)
  })
})

describe('"Log out" on this phone', () => {
  test('is not undone by an answer that comes after it with a new cookie', async () => {
    const browser = newBrowser(await newAccount())
    after(2 * DAY)

    // Both leave the phone with the same cookie.
    const [page, logout] = await Promise.all([
      browser.send('get', '/api/auth/me'),
      browser.send('post', '/api/auth/logout'),
    ])
    expect(loginOf(page)).not.toBeNull()
    browser.take(logout)
    browser.take(page)

    expect(browser.has('chorelog_login')).toBe(true)
    expect((await browser.send('get', '/api/auth/me')).status).toBe(401)
    // Also at the last moment of the cookie that came late.
    after(62 * DAY - MINUTE)
    expect((await browser.send('get', '/api/auth/me')).status).toBe(401)
  })

  test('stays when the cookie was renewed before it', async () => {
    const browser = newBrowser(await newAccount())
    after(2 * DAY)
    const [early, late] = await Promise.all([
      browser.send('get', '/api/auth/me'),
      browser.send('get', '/api/auth/me'),
    ])

    browser.take(early)
    browser.take(await browser.send('post', '/api/auth/logout'))
    browser.take(late)

    expect((await browser.send('get', '/api/auth/me')).status).toBe(401)
  })

  test('does not stand in the way of the next login', async () => {
    const user = await newAccount()
    const browser = newBrowser(user)
    browser.take(await browser.send('post', '/api/auth/logout'))

    const { email, password } = user
    browser.take(await browser.send('post', '/api/auth/login').send({ email, password }))

    expect((await browser.send('get', '/api/auth/me')).status).toBe(200)
  })

  test('leaves the other phones logged in', async () => {
    const user = await newAccount()
    const other = loginOf(
      await request(app)
        .post('/api/auth/login')
        .send({ email: user.email, password: user.password }),
    )

    await as(user).post('/api/auth/logout')

    expect((await me(other)).status).toBe(200)
  })
})
