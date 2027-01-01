// The browser steps that the flow tests, the speed script (scripts/measure-speed.js) and the README
// pictures (scripts/readme-pictures.js) share, so the labels of these pages are written in one place.
// The two faces of the app stand here too, with what a person does in another way on each.

import { preview } from 'vite'

// Where the flow tests find the app, with no slash at the end. It can have a path, like
// https://alp.example/chorelog.
export const APP_URL = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '')
const APP_PATH = new URL(APP_URL).pathname.replace(/\/$/, '')

// A page in a context with this opens a path under baseURL, like page.goto('./login'). Not '/login':
// that would leave the path of the app.
const openFrom = (baseURL) => ({ baseURL: `${baseURL}/` })

// A phone screen.
export function phoneContext(baseURL) {
  return {
    ...openFrom(baseURL),
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  }
}

// What the flow tests need to know of each face. withBars: the page when the bars of the browser take
// their part of the screen. allPlaces, allRooms: the name of the pick that shows every chore, in a home
// without rooms and in one with floors.
export const PHONE = {
  name: 'phone',
  context: phoneContext,
  screen: { width: 390, height: 844 },
  withBars: { width: 390, height: 660 },
  allPlaces: 'All',
  allRooms: 'All',
}
export const COMPUTER = {
  name: 'computer',
  context: (baseURL) => ({ ...openFrom(baseURL), viewport: { width: 1440, height: 900 } }),
  screen: { width: 1440, height: 900 },
  withBars: { width: 1440, height: 720 },
  allPlaces: 'All chores',
  allRooms: 'All rooms',
}

const touchContexts = new WeakSet()

// A new page of a face, in a context of its own. more: other options of the context.
export async function openFace(browser, face, baseURL, more = {}) {
  const context = await browser.newContext({ ...face.context(baseURL), ...more })
  if (face === PHONE) {
    touchContexts.add(context)
  }
  return context.newPage()
}

// A finger on the phone, the mouse on a computer.
export function press(part) {
  return touchContexts.has(part.page().context()) ? part.tap() : part.click()
}

export function pressAt(page, x, y) {
  return touchContexts.has(page.context()) ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)
}

// A place that says which chores show: in the row over the list on a phone, at the side on a computer.
// name: with the floor where a screen reader hears it too, like "Upstairs bathroom".
export function placePick(page, name) {
  return page
    .getByRole('group', { name: 'Show chores' })
    .locator('label')
    .filter({ has: page.getByRole('radio', { name, exact: true }) })
}

// All, a floor, or what is in no room. On a phone these words stand over the row.
export function placeWord(page, face, name) {
  const group = face === PHONE ? 'Show a floor' : 'Show chores'
  return page.getByRole('group', { name: group }).getByRole('button', { name, exact: true })
}

// path: of a page of the app, like "/login".
export function isAt(path) {
  return (url) => url.pathname === APP_PATH + path
}

// Opens a page of the menu, like a person does.
export async function openTab(page, name) {
  await press(
    page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true }),
  )
}

// For the speed script and the pictures. Serves the built app on the port, and sends /api on to the
// API: the one at apiURL, or else the one in vite.config.js. Throws when the API does not answer. It
// prints only warnings and errors, such as a proxy error when the API stops during a run.
export async function startPreview(port, apiURL) {
  const proxy = apiURL ? { '/api': { target: apiURL, changeOrigin: false } } : undefined
  const server = await preview({ preview: { port, strictPort: true, proxy }, logLevel: 'warn' })
  const baseURL = server.resolvedUrls.local[0].replace(/\/$/, '')
  const health = await fetch(baseURL + '/api/health').catch(() => null)
  if (health === null || !health.ok) {
    await server.close()
    throw new Error('The API does not answer. Start it first: npm start in backend/.')
  }
  return { server, baseURL }
}

// The login cookie of an answer from the API, such as "chorelog_login=abc", to send back as Cookie.
// Node keeps no cookies by itself, as a browser does.
export function cookieOf(answer) {
  return answer.headers.getSetCookie()[0].split(';')[0]
}

export async function register(page, { name, email, password }) {
  await page.goto('./register')
  await page.getByLabel('Your name').fill(name)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel(/^Password/).fill(password)
  await press(page.getByRole('button', { name: 'Make an account' }))
  await page.waitForURL(isAt('/start'))
}

// Opens the form on the page after register.
export async function openStartForm(page) {
  await press(page.getByRole('button', { name: 'Start a new household' }))
  await waitOutSecondTap(page)
}

export async function startHousehold(page, name) {
  await page.getByLabel('Household name').fill(name)
  await press(page.getByRole('button', { name: 'Start household' }))
}

// After a tap takes its button away, the app ignores a tap on the same spot for a moment: it
// takes it for a double tap (src/browser/secondTap.js). A script is faster than a person, so it waits.
export async function waitOutSecondTap(page) {
  await page.waitForTimeout(600)
}

// The page with the rooms comes after startHousehold. After it comes the page with the invite code.
// name: another one after a trial that was kept.
export async function skipRooms(page, name = 'Skip for now') {
  const button = page.getByRole('button', { name })
  await button.waitFor()
  await waitOutSecondTap(page)
  await press(button)
}

export async function leaveInvitePage(page) {
  const button = page.getByRole('button', { name: 'Go to my household' })
  await button.waitFor()
  await waitOutSecondTap(page)
  await press(button)
}

// Fills in the login form and sends it. The page must be on /login.
export async function sendLogIn(page, { email, password }) {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel(/^Password/).fill(password)
  await press(page.getByRole('button', { name: /^Log in/ }))
}
