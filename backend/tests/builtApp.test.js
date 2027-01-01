const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')

// A small build in tests/builtApp/, so these tests don't need npm run build in frontend/.
jest.mock('../config/appFolder', () => require('node:path').join(__dirname, 'builtApp'))

const { app, request } = require('./helpers')
const { inlineHashes } = require('../middleware/securityHeaders')

const ROOT = '<div id="root"></div>'

test('the address of a page gives the app, also on a reload', async () => {
  for (const address of [
    '/',
    '/points',
    '/history/chores/12',
    '/stats/chores/12',
    '/start?code=ABC',
    '/people/',
  ]) {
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

test('npm run dev gives only the API, also when there is a build', () => {
  const { env } = require('../package.json').nodemonConfig
  const folderWith = (settings) => {
    const before = process.env
    process.env = { ...before, ...settings }
    let folder
    jest.isolateModules(() => {
      folder = jest.requireActual('../config/appFolder')
    })
    process.env = before
    return folder
  }
  // As if there is a build, also on a PC that never made one. Jest looks for its own files too.
  const isThere = fs.existsSync
  const exists = jest
    .spyOn(fs, 'existsSync')
    .mockImplementation((file) => /dist.index\.html$/.test(file) || isThere(file))

  expect(folderWith(env)).toBeNull()
  expect(folderWith({ API_ONLY: '' })).toMatch(/dist$/)
  exists.mockRestore()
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

// The test knows the script and the style by their text, as a browser does.
test('the browser may use the script and the style of the page color, and no other inline one', async () => {
  const hashOf = (text) => crypto.createHash('sha256').update(text).digest('base64')
  const script = "\n      document.documentElement.dataset.theme = 'light'\n    "
  const style = '\n      html {\n        background-color: #fff8ed;\n      }\n    '

  const res = await request(app).get('/points')

  const policy = res.headers['content-security-policy'].split(';')
  expect(policy).toContain(`script-src 'self' 'sha256-${hashOf(script)}'`)
  expect(policy).toContain(`style-src 'self' 'sha256-${hashOf(style)}'`)
  expect(policy).toContain("default-src 'self'")
})

test('the hash is the same for every kind of line end', () => {
  const html = fs.readFileSync(path.join(__dirname, 'builtApp/index.html'), 'utf8')
  const withLineEnd = (lineEnd) => html.replace(/\r\n?|\n/g, lineEnd)
  const read = jest.spyOn(fs, 'readFileSync')

  const [unix, windows] = ['\n', '\r\n'].map((lineEnd) => {
    read.mockReturnValueOnce(withLineEnd(lineEnd))
    return inlineHashes('any')
  })
  read.mockRestore()

  expect(windows).toEqual(unix)
})
