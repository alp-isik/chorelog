// The browser steps that the flow test (main-flows.js), the speed script (scripts/measure-speed.js)
// and the README pictures (scripts/readme-pictures.js) share, so the labels of these pages are
// written in one place.

import { preview } from 'vite'

// A phone screen. A page in this context opens a path from baseURL, like page.goto('/login').
export function phoneContext(baseURL) {
  return { baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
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
  await page.goto('/register')
  await page.getByLabel('Your name').fill(name)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel(/^Password/).fill(password)
  await page.getByRole('button', { name: 'Make an account' }).click()
  await page.waitForURL((url) => url.pathname === '/start')
}

export async function startHousehold(page, name) {
  await page.getByLabel('Household name').fill(name)
  await page.getByRole('button', { name: 'Start household' }).click()
}

// After a tap takes its button away, the app ignores a tap on the same spot for a moment: it
// takes it for a double tap (src/browser/secondTap.js). A script is faster than a person, so it waits.
export async function waitOutSecondTap(page) {
  await page.waitForTimeout(600)
}

// The page with the invite code comes after startHousehold. Its button is where "Start household" was.
export async function leaveInvitePage(page) {
  const button = page.getByRole('button', { name: 'Go to my household' })
  await button.waitFor()
  await waitOutSecondTap(page)
  await button.click()
}

// Fills in the login form and sends it. The page must be on /login.
export async function sendLogIn(page, { email, password }) {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel(/^Password/).fill(password)
  await page.getByRole('button', { name: /^Log in/ }).click()
}
