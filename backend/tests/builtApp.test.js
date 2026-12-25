const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')

// A small build in tests/builtApp/, so these tests don't need npm run build in frontend/.
jest.mock('../config/appFolder', () => require('node:path').join(__dirname, 'builtApp'))

const { app, request } = require('./helpers')
const { inlineScriptHashes } = require('../middleware/builtApp')

const ROOT = '<div id="root"></div>'

test('the address of a page gives the app, also on a reload', async () => {
  for (const address of ['/', '/points', '/stats/chores/12', '/start?code=ABC', '/people/']) {
    const res = await request(app).get(address)

    expect(res.status).toBe(200)
    expect(res.type).toBe('text/html')
    expect(res.text).toContain(ROOT)
  }
})

test('an unknown address of the API answers 404 in JSON, not with the app', async () => {
  for (const address of ['/api', '/api/nope', '/api/nope.js']) {
    const res = await request(app).get(address)

    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: 'Route not found.' })
  }
})

test('a file that is not there answers 404, not with the app', async () => {
  for (const address of ['/assets/index-old.js', '/favicon-99.png', '/.env']) {
    const res = await request(app).get(address)

    expect(res.status).toBe(404)
    expect(res.text).not.toContain(ROOT)
    expect(res.headers['cache-control']).toBeUndefined()
  }
})

test('only a read gets the app', async () => {
  const res = await request(app).post('/points')

  expect(res.status).toBe(404)
  expect(res.body).toEqual({ error: 'Route not found.' })
})

test('a browser keeps the files with a hash in their name, and asks again for the others', async () => {
  const cacheOf = async (address) => (await request(app).get(address)).headers['cache-control']

  expect(await cacheOf('/assets/index-abc123.js')).toBe('public, max-age=31536000, immutable')
  expect(await cacheOf('/')).toBe('no-cache')
  expect(await cacheOf('/points')).toBe('no-cache')
  expect(await cacheOf('/manifest.webmanifest')).toBe('public, max-age=0')
})

// The tests know the script by its text, as a browser does.
test('the browser may run the script for light and dark, and no other inline script', async () => {
  const script = "\n      document.documentElement.dataset.theme = 'light'\n    "
  const hash = crypto.createHash('sha256').update(script).digest('base64')

  const res = await request(app).get('/points')

  const policy = res.headers['content-security-policy'].split(';')
  expect(policy).toContain(`script-src 'self' 'sha256-${hash}'`)
  expect(policy).toContain("style-src 'self'")
  expect(policy).toContain("default-src 'self'")
})

test('the hash is the same for every kind of line end', () => {
  const html = fs.readFileSync(path.join(__dirname, 'builtApp/index.html'), 'utf8')
  const withLineEnd = (lineEnd) => html.replace(/\r\n?|\n/g, lineEnd)
  const read = jest.spyOn(fs, 'readFileSync')

  const [unix, windows] = ['\n', '\r\n'].map((lineEnd) => {
    read.mockReturnValueOnce(withLineEnd(lineEnd))
    return inlineScriptHashes('any')
  })
  read.mockRestore()

  expect(windows).toEqual(unix)
})
