const { app, request, newAccount } = require('./helpers')

// The address limit on login, in its own file: every test sends from one
// address, so in tests/rateLimits.test.js its count would depend on the
// other tests. Jest gives each file its own copy of the app, so it starts at zero.
process.env.RATE_LIMITS = 'on'

// The test checks 54 passwords, one after the other, and bcrypt is slow on
// purpose. On a busy CI machine that takes longer than Jest's limit of 5 s.
jest.setTimeout(30 * 1000)

const login = (email, password) => request(app).post('/api/auth/login').send({ email, password })

test("one address gets 429 for every email after 50 failed logins; right tries and tries the email limit blocked don't count", async () => {
  const user = await newAccount('address')
  const madeUpEmail = (i) => `nobody-${process.pid}-${i}@test.com`

  // 10 failed tries lock this email. The 20 tries after them are blocked by
  // the limit per email, so they don't count for the address.
  for (let i = 0; i < 10; i++) {
    expect((await login(madeUpEmail('locked'), 'guess')).status).toBe(401)
  }
  for (let i = 0; i < 20; i++) {
    expect((await login(madeUpEmail('locked'), 'guess')).status).toBe(429)
  }

  // 39 more on other emails: 49 failed tries in all.
  for (let i = 0; i < 39; i++) {
    expect((await login(madeUpEmail(i), 'guess')).status).toBe(401)
  }
  for (let i = 0; i < 3; i++) {
    expect((await login(user.email, user.password)).status).toBe(200)
  }
  expect((await login(madeUpEmail(39), 'guess')).status).toBe(401)

  const blocked = await login(user.email, user.password)
  expect(blocked.status).toBe(429)
  expect(blocked.body.error).toBe('Too many wrong tries. Wait 15 minutes and try again.')
  expect((await login(madeUpEmail(40), 'guess')).status).toBe(429)
})
