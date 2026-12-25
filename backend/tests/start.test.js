const { spawnSync } = require('node:child_process')
const path = require('node:path')

const SERVER = path.join(__dirname, '../server.js')

// Starts the real server and gives what it printed. Nothing listens on port 1, so a start that gets
// as far as the database stops there.
function start(settings) {
  const { status, stderr } = spawnSync(process.execPath, [SERVER], {
    env: { ...process.env, DB_HOST: '127.0.0.1', DB_PORT: '1', ...settings },
    encoding: 'utf8',
  })
  return { status, stderr }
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
