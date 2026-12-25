const { spawnSync } = require('node:child_process')
const path = require('node:path')

const SERVER = path.join(__dirname, '../server.js')

// Starts the real server and gives what it printed. Nothing listens on port 1, so a start that gets
// as far as the database stops there.
function start(settings) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [SERVER], {
    env: { ...process.env, DB_HOST: '127.0.0.1', DB_PORT: '1', ...settings },
    encoding: 'utf8',
  })
  return { status, stdout, stderr }
}

const MAIL = {
  SMTP_HOST: 'smtp.example.com',
  SMTP_USER: 'chorelog',
  SMTP_PASSWORD: 'a-made-up-key',
  MAIL_FROM: 'ChoreLog <hello@chorelog.example>',
  APP_URL: 'https://chorelog.example',
}

test('the server does not start with a JWT_SECRET under 32 bytes', () => {
  const { status, stderr } = start({ JWT_SECRET: 'a'.repeat(31) })

  expect(status).toBe(1)
  expect(stderr).toContain('JWT_SECRET in .env is too short')
})

test('with 32 bytes it goes on to the database', () => {
  const { stderr } = start({ JWT_SECRET: 'a'.repeat(32) })

  expect(stderr).not.toContain('JWT_SECRET')
  expect(stderr).toContain('ECONNREFUSED')
})

test('the server does not start with a TRUST_PROXY that is not a number', () => {
  for (const value of ['true', '-1', '127.0.0.1']) {
    const { status, stderr } = start({ JWT_SECRET: 'a'.repeat(32), TRUST_PROXY: value })

    expect(status).toBe(1)
    expect(stderr).toContain('TRUST_PROXY in .env must be a number')
  }
})

test('on a host with no mail settings, the start says that nobody gets a link for a password', () => {
  const secret = { JWT_SECRET: 'a'.repeat(32) }
  const WARNING = 'a person who forgot their password gets no link'

  expect(start({ ...secret, NODE_ENV: 'production' }).stderr).toContain(WARNING)
  expect(start({ ...secret, ...MAIL, NODE_ENV: 'production' }).stderr).not.toContain(WARNING)
  expect(start({ ...secret, NODE_ENV: 'development' }).stderr).not.toContain(WARNING)
})

test('the server does not start with half of the mail settings', () => {
  for (const name of Object.keys(MAIL)) {
    const { status, stderr } = start({ JWT_SECRET: 'a'.repeat(32), ...MAIL, [name]: '' })

    expect(status).toBe(1)
    expect(stderr).toContain(`The mails also need, in .env: ${name}.`)
  }
})

test('the server does not start with an APP_URL that is not the address of a site', () => {
  for (const value of [
    'chorelog.example',
    'https://chorelog.example/login',
    'ftp://chorelog.example',
  ]) {
    const { status, stderr } = start({ JWT_SECRET: 'a'.repeat(32), ...MAIL, APP_URL: value })

    expect(status).toBe(1)
    expect(stderr).toContain('APP_URL in .env must be an address')
  }
})
