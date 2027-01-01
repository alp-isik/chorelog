const { spawn, spawnSync } = require('node:child_process')
const { once } = require('node:events')
const http = require('node:http')
const path = require('node:path')

const SERVER = path.join(__dirname, '../server.js')

const GOOD_SECRET = 'a'.repeat(32)

// Starts the real server and gives its exit code and what it printed. Nothing listens on port 1, so
// a start that gets as far as the database stops there.
function start(settings) {
  return spawnSync(process.execPath, [SERVER], {
    env: {
      ...process.env,
      DB_HOST: '127.0.0.1',
      DB_PORT: '1',
      JWT_SECRET: GOOD_SECRET,
      ...settings,
    },
    encoding: 'utf8',
  })
}

const MAIL = {
  MAIL_API_KEY: 'a-made-up-key',
  MAIL_PROJECT_ID: 'a-made-up-project',
  MAIL_FROM: 'ChoreLog <hello@chorelog.example>',
  APP_URL: 'https://chorelog.example',
}

test('the server does not start with a JWT_SECRET under 32 bytes', () => {
  const { status, stderr } = start({ JWT_SECRET: 'a'.repeat(31) })

  expect(status).toBe(1)
  expect(stderr).toContain('JWT_SECRET in .env is too short')
})

test('with 32 bytes it goes on to the database', () => {
  const { stderr } = start({ JWT_SECRET: GOOD_SECRET })

  expect(stderr).not.toContain('JWT_SECRET')
  expect(stderr).toContain('ECONNREFUSED')
})

test('the server does not start with a TRUST_PROXY that is not a number', () => {
  for (const value of ['true', '-1', '127.0.0.1']) {
    const { status, stderr } = start({ TRUST_PROXY: value })

    expect(status).toBe(1)
    expect(stderr).toContain('TRUST_PROXY in .env must be a number')
  }
})

test('on a host with no mail settings, the start says that nobody gets a link for a password', () => {
  const WARNING = 'a person who forgot their password gets no link'

  expect(start({ NODE_ENV: 'production' }).stderr).toContain(WARNING)
  expect(start({ ...MAIL, NODE_ENV: 'production' }).stderr).not.toContain(WARNING)
  expect(start({ NODE_ENV: 'development' }).stderr).not.toContain(WARNING)
})

test('on a host with no TRUST_PROXY, the start says what goes wrong behind a proxy', () => {
  const WARNING = 'No TRUST_PROXY'

  expect(start({ NODE_ENV: 'production', TRUST_PROXY: '' }).stderr).toContain(WARNING)
  // 0 is an answer too: no proxy.
  for (const value of ['0', '1']) {
    expect(start({ NODE_ENV: 'production', TRUST_PROXY: value }).stderr).not.toContain(WARNING)
  }
  expect(start({ NODE_ENV: 'development', TRUST_PROXY: '' }).stderr).not.toContain(WARNING)
})

test('the server does not start with half of the mail settings', () => {
  for (const name of Object.keys(MAIL)) {
    const { status, stderr } = start({ ...MAIL, [name]: '' })

    expect(status).toBe(1)
    expect(stderr).toContain(`The mails also need, in .env: ${name}.`)
  }
})

test('the server does not start with a MAIL_FROM that is not a name and an email', () => {
  for (const value of ['hello@chorelog.example', 'ChoreLog', 'ChoreLog <chorelog.example>']) {
    const { status, stderr } = start({ ...MAIL, MAIL_FROM: value })

    expect(status).toBe(1)
    expect(stderr).toContain('MAIL_FROM in .env must be a name and an email')
  }
})

test('the server does not start with an APP_URL that is not the address of a site', () => {
  for (const value of [
    'chorelog.example',
    'https://chorelog.example/login?code=ABC',
    'https://chorelog.example/#login',
    'https://chorelog.example//',
    'ftp://chorelog.example',
  ]) {
    const { status, stderr } = start({ ...MAIL, APP_URL: value })

    expect(status).toBe(1)
    expect(stderr).toContain('APP_URL in .env must be an address')
  }
})

test('the server starts with an APP_URL that has a path', () => {
  for (const value of ['https://alp.example/chorelog', 'https://alp.example/apps/chorelog/']) {
    const { stderr } = start({ APP_URL: value })

    expect(stderr).not.toContain('APP_URL')
    expect(stderr).toContain('ECONNREFUSED')
  }
})

// The real server with the small build of tests/builtApp/, which is for a whole domain.
const WITH_BUILD = `
  const folder = require.resolve('./config/appFolder')
  const exports = require('node:path').resolve('tests/builtApp')
  require.cache[folder] = { id: folder, loaded: true, children: [], exports }
  require('./server.js')
`

test('the server does not start with an app that was built for another path', () => {
  const startWith = (APP_URL) =>
    spawnSync(process.execPath, ['-e', WITH_BUILD], {
      cwd: path.dirname(SERVER),
      env: { ...process.env, DB_HOST: '127.0.0.1', DB_PORT: '1', JWT_SECRET: GOOD_SECRET, APP_URL },
      encoding: 'utf8',
    })

  const other = startWith('https://alp.example/chorelog')
  const same = startWith('https://chorelog.example')

  expect(other.status).toBe(1)
  expect(other.stderr).toContain('is built for /, but APP_URL says /chorelog/')
  expect(same.stderr).toContain('ECONNREFUSED')
})

// The README pictures need no mails, and their app has no APP_URL.
test('the API for the README pictures starts on a PC with mail settings', () => {
  const script = path.join(path.dirname(SERVER), 'scripts/readmeApi.js')
  const { stderr } = spawnSync(process.execPath, [script, '2026-12-17T19:30:00+01:00'], {
    env: { ...process.env, ...MAIL, DB_HOST: '127.0.0.1', DB_PORT: '1', JWT_SECRET: GOOD_SECRET },
    encoding: 'utf8',
  })

  expect(stderr).not.toContain('The mails also need')
  expect(stderr).toContain('ECONNREFUSED')
})

async function freePort() {
  const server = http.createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  server.close()
  return port
}

// The real server on the test database. Windows has no SIGTERM, so a message stands for the signal.
// The delete of old trials is off: it could take one of another test file.
const RUN = `
  require('./services/trial').keepDeletingOldTrials = () => {}
  process.on('message', () => process.emit('SIGTERM'))
  require('./server.js')
`

// Also after a test that failed: a server that goes on would keep Jest open.
let server
afterEach(() => server?.kill())

test('told to stop, the server answers the request that is on its way, and ends', async () => {
  const port = await freePort()
  server = spawn(process.execPath, ['-e', RUN], {
    cwd: path.dirname(SERVER),
    env: { ...process.env, JWT_SECRET: GOOD_SECRET, PORT: port },
    stdio: ['ignore', 'pipe', 'inherit', 'ipc'],
  })
  const ended = once(server, 'exit')
  for await (const text of server.stdout.iterator({ destroyOnReturn: false })) {
    if (String(text).includes('Server running')) {
      break
    }
  }
  const body = JSON.stringify({ email: 'nobody@test.com', password: 'test1234' })
  const request = http.request({
    port,
    host: '127.0.0.1',
    method: 'POST',
    path: '/api/auth/login',
    headers: { 'Content-Type': 'application/json', 'Content-Length': body.length },
  })
  request.write(body.slice(0, 10))
  await new Promise((resolve) => setTimeout(resolve, 300))

  server.send('stop')
  await new Promise((resolve) => setTimeout(resolve, 300))
  request.end(body.slice(10))
  const [answer] = await once(request, 'response')
  answer.resume()

  // The answer needs the database: that closes after it.
  expect(answer.statusCode).toBe(401)
  expect(await ended).toEqual([0, null])
}, 15000)
