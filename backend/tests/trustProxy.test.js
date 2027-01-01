const request = require('supertest')

// The limits count per address, so a visitor who can fake one gets around them.
process.env.RATE_LIMITS = 'on'

// The app reads TRUST_PROXY when it loads, so each test loads its own copy, with counters at zero.
// "" means not set: .env does not replace a value that is set already.
function loadAppWith(trustProxy) {
  process.env.TRUST_PROXY = trustProxy
  let app
  jest.isolateModules(() => {
    app = require('../app')
  })
  return app
}

// How many requests this address has left. Each one counts, also with an unknown route.
async function triesLeft(app, forwardedFor) {
  const res = await request(app).get('/api/nope').set('X-Forwarded-For', forwardedFor)
  return Number(res.headers['x-ratelimit-remaining'])
}

afterEach(() => jest.restoreAllMocks())

test('without TRUST_PROXY, a faked address does not give new tries', async () => {
  // The limiter warns once that a proxy sent the header and the setting is off.
  jest.spyOn(console, 'error').mockImplementation(() => {})
  const app = loadAppWith('')

  expect(await triesLeft(app, '203.0.113.1')).toBe(299)
  expect(await triesLeft(app, '203.0.113.2')).toBe(298)
})

test('with one proxy, each visitor has their own tries, by the address that the proxy adds', async () => {
  const app = loadAppWith('1')

  expect(await triesLeft(app, '203.0.113.1')).toBe(299)
  expect(await triesLeft(app, '203.0.113.2')).toBe(299)
  // This visitor sent a header of their own. The proxy put the real address after it.
  expect(await triesLeft(app, '198.51.100.7, 203.0.113.1')).toBe(298)
})
