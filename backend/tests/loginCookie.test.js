const { app, request, loginOf, newAccount, as } = require('./helpers')

const LOGIN_LENGTH = 60 * 24 * 60 * 60

const login = (user) =>
  request(app).post('/api/auth/login').send({ email: user.email, password: user.password })

// The parts of the login cookie that an answer sets, like "HttpOnly".
function partsOf(res) {
  const cookies = res.headers['set-cookie'].filter((cookie) => cookie.startsWith('chorelog_login='))
  expect(cookies).toHaveLength(1)
  return cookies[0].split('; ')
}

const maxAgeOf = (parts) =>
  Number(parts.find((part) => part.startsWith('Max-Age=')).slice('Max-Age='.length))

// A browser drops a cookie that ended before now, when its name and path are the same.
function takesLoginAway(res) {
  const parts = partsOf(res)
  const expires = parts.find((part) => part.startsWith('Expires=')).slice('Expires='.length)
  return (
    parts[0] === 'chorelog_login=' && parts.includes('Path=/api') && new Date(expires) < new Date()
  )
}

test('the login is a cookie that no script can read, only for the API of this site', async () => {
  const res = await login(await newAccount())

  const parts = partsOf(res)
  expect(parts).toEqual(expect.arrayContaining(['HttpOnly', 'SameSite=Strict', 'Path=/api']))
  expect(maxAgeOf(parts)).toBeGreaterThan(LOGIN_LENGTH - 60)
  expect(maxAgeOf(parts)).toBeLessThanOrEqual(LOGIN_LENGTH)
})

test('no answer has the token in its text', async () => {
  const user = await newAccount()

  const answers = [
    await login(user),
    await as(user)
      .patch('/api/auth/password')
      .send({ currentPassword: user.password, newPassword: 'new-pass-99' }),
  ]

  for (const res of answers) {
    expect(res.status).toBe(200)
    expect(res.text).not.toContain(loginOf(res).token)
  }
})

test('the cookie is only for https when the visitor came by https', async () => {
  const user = await newAccount()
  const overHttp = await login(user)
  app.set('trust proxy', 1)
  const overHttps = await login(user).set('X-Forwarded-Proto', 'https')
  app.set('trust proxy', 0)

  expect(partsOf(overHttp)).not.toContain('Secure')
  expect(partsOf(overHttps)).toContain('Secure')
})

test('a log out takes the cookie away, also one that is too old', async () => {
  const user = await newAccount()

  for (const who of [user, { token: 'too-old' }]) {
    const res = await as(who).post('/api/auth/logout')

    expect(res.status).toBe(204)
    expect(takesLoginAway(res)).toBe(true)
  }
})

test('a log out everywhere and a deleted account take it away too', async () => {
  const [one, other] = [await newAccount(), await newAccount()]

  const everywhere = await as(one).post('/api/auth/logout-everywhere')
  const deleted = await as(other).delete('/api/auth/me').send({ currentPassword: other.password })

  expect(takesLoginAway(everywhere)).toBe(true)
  expect(takesLoginAway(deleted)).toBe(true)
})

test('a login in another header counts for nothing', async () => {
  const { token } = await newAccount()

  const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)

  expect(res.status).toBe(401)
  expect(res.body.error).toBe('You are not logged in.')
})
