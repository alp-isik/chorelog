const { app, request, newUser, as } = require('./helpers')

const REFUSED = 'This change came from another site.'

// The browser adds these headers itself, with the login cookie of the visitor.
function rename(user, headers) {
  return as(user).patch('/api/household').set(headers).send({ name: 'Renamed' })
}

test('a change from another site is refused, also with a good login', async () => {
  const user = await newUser()

  const answers = await Promise.all([
    rename(user, { 'Sec-Fetch-Site': 'cross-site', Origin: 'https://other.example' }),
    // Another name under the same domain is another site too.
    rename(user, { 'Sec-Fetch-Site': 'same-site', Origin: 'https://other.chorelog.example' }),
    // A browser that does not send Sec-Fetch-Site.
    rename(user, { Host: 'chorelog.example', Origin: 'https://other.example' }),
    rename(user, { Host: 'chorelog.example', Origin: 'null' }),
  ])

  for (const res of answers) {
    expect(res.status).toBe(403)
    expect(res.body.error).toBe(REFUSED)
  }
  expect((await as(user).get('/api/household')).body.household.name).not.toBe('Renamed')
})

test('a change from our own page works, and one from a script too', async () => {
  const user = await newUser()

  const answers = await Promise.all([
    // The dev server passes a request on under another address: Sec-Fetch-Site still knows.
    rename(user, { 'Sec-Fetch-Site': 'same-origin', Origin: 'http://localhost:5173' }),
    rename(user, { Host: 'chorelog.example', Origin: 'https://chorelog.example' }),
    rename(user, { Host: '192.168.1.5:5173', Origin: 'http://192.168.1.5:5173' }),
    rename(user, {}),
  ])

  expect(answers.map((res) => res.status)).toEqual([200, 200, 200, 200])
})

test('another site can not log a visitor in or out', async () => {
  const user = await newUser()
  const fromOtherSite = { 'Sec-Fetch-Site': 'cross-site', Origin: 'https://other.example' }

  const login = await request(app)
    .post('/api/auth/login')
    .set(fromOtherSite)
    .send({ email: user.email, password: user.password })
  const logout = await as(user).post('/api/auth/logout').set(fromOtherSite)

  for (const res of [login, logout]) {
    expect(res.status).toBe(403)
    expect(res.headers['set-cookie']).toBeUndefined()
  }
})

test('no other site may read an answer of the API', async () => {
  const ask = await request(app)
    .options('/api/auth/login')
    .set('Origin', 'https://other.example')
    .set('Access-Control-Request-Method', 'POST')
  const read = await request(app).get('/api/health').set('Origin', 'https://other.example')

  for (const res of [ask, read]) {
    expect(res.headers['access-control-allow-origin']).toBeUndefined()
  }
})
