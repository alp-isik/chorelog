// The app under a path of a domain that other apps use too: https://alp.example/chorelog.

const mockFs = require('node:fs')
const mockPath = require('node:path')

Object.assign(process.env, {
  MAIL_API_KEY: 'a-made-up-key',
  MAIL_PROJECT_ID: 'a-made-up-project',
  MAIL_FROM: 'ChoreLog <hello@chorelog.example>',
  // The slash at the end must not come twice.
  APP_URL: 'https://alp.example/chorelog/',
})

// The small build of tests/builtApp/, as npm run build makes it with this APP_URL.
jest.mock('../config/appFolder', () => {
  const folder = mockFs.mkdtempSync(mockPath.join(require('node:os').tmpdir(), 'chorelog-build-'))
  mockFs.cpSync(mockPath.join(__dirname, 'builtApp'), folder, { recursive: true })
  const page = mockPath.join(folder, 'index.html')
  const html = mockFs.readFileSync(page, 'utf8')
  mockFs.writeFileSync(page, html.replace('/assets/', '/chorelog/assets/'))
  return folder
})

const { randomUUID } = require('node:crypto')
const { app, request, loginOf } = require('./helpers')
const folder = require('../config/appFolder')
const { sendResetLink } = require('../services/passwordReset')

const ROOT = '<div id="root"></div>'
const AUTH = '/chorelog/api/auth'

function register(email = `${randomUUID()}@test.com`) {
  return request(app)
    .post(`${AUTH}/register`)
    .send({ username: 'Mia', email, password: 'test1234' })
}

afterAll(() => mockFs.rmSync(folder, { recursive: true }))

test('a page of the app opens under the path, also on a reload', async () => {
  for (const address of ['/chorelog/', '/chorelog/people/settings', '/chorelog/start?code=ABC']) {
    const res = await request(app).get(address)

    expect(res.status).toBe(200)
    expect(res.text).toContain(ROOT)
  }
  expect((await request(app).get('/chorelog/assets/index-abc123.js')).status).toBe(200)
})

test('the address with no slash at the end goes to the one with a slash, and keeps its query', async () => {
  for (const [address, to] of [
    ['/chorelog', '/chorelog/'],
    ['/chorelog?from=chat', '/chorelog/?from=chat'],
  ]) {
    const res = await request(app).get(address)

    expect(res.status).toBe(302)
    expect(res.headers.location).toBe(to)
  }
})

test('outside the path there is no app, and the answer says where it is', async () => {
  for (const address of ['/', '/login', '/api/auth/me', '/chorelog2', '/chorelog-other/']) {
    const res = await request(app).get(address)

    expect(res.status).toBe(404)
    expect(res.body.error).toBe(
      'ChoreLog is at /chorelog/. A proxy in front of it must send this path on.',
    )
  }
})

test('the health check of a host works with the path and without it', async () => {
  for (const address of ['/chorelog/api/health', '/api/health']) {
    expect((await request(app).get(address)).status).toBe(200)
  }
})

test('the login cookie goes only to the API under the path, and a log out takes it away there', async () => {
  const registered = await register()
  const cookie = `chorelog_login=${loginOf(registered).token}`
  const me = await request(app).get(`${AUTH}/me`).set('Cookie', cookie)
  const loggedOut = await request(app).post(`${AUTH}/logout`).set('Cookie', cookie)

  expect(me.status).toBe(200)
  // The second one of the log out is the id of the login that ended.
  const cookies = [...registered.headers['set-cookie'], ...loggedOut.headers['set-cookie']]
  expect(cookies.map((text) => text.split('=')[0])).toEqual([
    'chorelog_login',
    'chorelog_login',
    'chorelog_logged_out',
  ])
  for (const text of cookies) {
    expect(text.split('; ')).toContain('Path=/chorelog/api')
  }
})

test('the link for a new password has the path', async () => {
  const email = `${randomUUID()}@test.com`
  await register(email)

  // The mail service is a fake one: no mail leaves the PC.
  const send = jest.spyOn(global, 'fetch').mockResolvedValue(new Response('{"emails":[]}'))

  await sendResetLink(email)

  const mail = JSON.parse(send.mock.calls[0][1].body)
  send.mockRestore()
  expect(mail.to).toEqual([{ email }])
  expect(mail.text).toMatch(/^https:\/\/alp\.example\/chorelog\/new-password#\S+$/m)
})
