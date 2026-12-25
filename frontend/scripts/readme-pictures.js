// Takes the pictures in the README from the running app and writes them to docs/. Run it after a
// change to the look: npm run readme:pictures
// It needs MySQL and backend/.env, and nothing else: it builds the app, starts its own API
// (backend/scripts/readmeApi.js, on the database chorelog_readme) and stops it at the end.
// Chrome draws the pictures (Playwright with the installed Chrome), so no image library is needed.

import { fork } from 'node:child_process'
import { once } from 'node:events'
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { phoneContext, startPreview } from '../e2e/app-steps.js'
import { NOW, fillHousehold } from './readme-household.js'

const API_SCRIPT = fileURLToPath(new URL('../../backend/scripts/readmeApi.js', import.meta.url))
const BACKEND_FOLDER = fileURLToPath(new URL('../../backend/', import.meta.url))
const DOCS_FOLDER = new URL('../../docs/', import.meta.url)
const PREVIEW_PORT = 4175

// Each picture shows its phones side by side. heading: the page's h1, so a wrong page stops the run.
// chore: the page of this chore. taps: the buttons to tap first, for a sheet over the page.
const PICTURES = [
  {
    file: 'screenshot.webp',
    phones: [
      { path: '/', heading: 'Chores', theme: 'light' },
      { path: '/', heading: 'Chores', theme: 'dark' },
    ],
  },
  {
    file: 'dinner.webp',
    phones: [
      { path: '/', heading: 'Chores', theme: 'light', taps: ['Log Make dinner'] },
      { path: '/', heading: 'Chores', theme: 'dark', taps: ['Log Make dinner', 'Pasta, open'] },
    ],
  },
  {
    file: 'household.webp',
    phones: [
      { path: '/points', heading: 'Points', theme: 'light' },
      { path: '/people', heading: 'People', theme: 'dark' },
    ],
  },
  {
    file: 'stats.webp',
    phones: [
      { path: '/stats/how-often', heading: 'How often', theme: 'light' },
      { chore: 'Make dinner', heading: 'Make dinner', theme: 'dark' },
    ],
  },
]
// A big phone, so the last row of Chores is whole.
const SCREEN = { width: 430, height: 952 }
// Sharp on a screen with 2 pixels per dot. The sizes below are in those pixels.
const SCALE = 2
const LAYOUT = { gap: 20 * SCALE, corner: 28 * SCALE, line: SCALE, quality: 0.8 }

// Resolves with the running API and its address.
async function startApi() {
  const api = fork(API_SCRIPT, [NOW], { cwd: BACKEND_FOLDER })
  const stopped = once(api, 'exit').then(() => {
    throw new Error('The API for the pictures did not start. The reason is above.')
  })
  const [port] = await Promise.race([once(api, 'message'), stopped])
  return { api, apiURL: `http://localhost:${port}` }
}

// Runs in the page. True when the painted pictures on the screen show: PageArt hides each one until
// it has loaded. The ones further down load only on a scroll.
function paintingsShow() {
  return [...document.images].every((image) => {
    const { top, width } = image.getBoundingClientRect()
    const isOnScreen = width > 0 && top < window.innerHeight
    return !isOnScreen || (image.complete && image.checkVisibility({ visibilityProperty: true }))
  })
}

// The page as a phone shows it, as a PNG.
async function takePhone(browser, baseURL, cookie, { path, heading, theme, taps = [] }) {
  const context = await browser.newContext({
    ...phoneContext(baseURL),
    viewport: SCREEN,
    deviceScaleFactor: SCALE,
    colorScheme: theme,
    reducedMotion: 'reduce',
    locale: 'en-GB',
  })
  await context.clock.setFixedTime(NOW)
  const [name, value] = cookie.split('=')
  await context.addCookies([{ name, value, url: `${baseURL}/api` }])
  // The mark that this phone has a login (src/api/request.js).
  await context.addInitScript(() => localStorage.setItem('chorelog.login', 'pictures'))
  const page = await context.newPage()
  await page.goto(path, { waitUntil: 'networkidle' })
  await page.getByRole('heading', { level: 1, name: heading }).waitFor()
  await page.getByText('Loading').waitFor({ state: 'detached' })
  for (const name of taps) {
    // "Your usual" and the category can both show the chore: either button opens its sheet.
    await page.getByRole('button', { name, exact: true }).first().click()
  }
  await page.waitForFunction(paintingsShow)
  await page.evaluate(() => document.fonts.ready)
  const png = await page.screenshot()
  await context.close()
  return png
}

// Runs in the page. Draws the phones next to each other, with round corners, a thin grey line so a
// light phone shows on a white page and a dark one on a dark page, and nothing behind them.
async function drawPhones({ phones, gap, corner, line, quality }) {
  const images = await Promise.all(
    phones.map(async (base64) => {
      const image = new Image()
      image.src = `data:image/png;base64,${base64}`
      await image.decode()
      return image
    }),
  )
  const { width, height } = images[0]
  const canvas = document.createElement('canvas')
  canvas.width = images.length * width + (images.length - 1) * gap
  canvas.height = height
  const context = canvas.getContext('2d')
  images.forEach((image, i) => {
    const left = i * (width + gap)
    context.save()
    context.beginPath()
    context.roundRect(left, 0, width, height, corner)
    context.clip()
    context.drawImage(image, left, 0)
    context.restore()
    context.beginPath()
    context.roundRect(left + line / 2, line / 2, width - line, height - line, corner - line / 2)
    context.lineWidth = line
    context.strokeStyle = '#8c8c94'
    context.stroke()
  })
  return canvas.toDataURL('image/webp', quality).split(',')[1]
}

async function main() {
  const { api, apiURL } = await startApi()
  let server = null
  let browser = null
  try {
    const started = await startPreview(PREVIEW_PORT, apiURL)
    server = started.server
    const { cookie, choreIds } = await fillHousehold(apiURL)
    browser = await chromium.launch({ channel: 'chrome' })
    const drawingPage = await browser.newPage()

    for (const { file, phones } of PICTURES) {
      const shots = []
      for (const phone of phones) {
        const path = phone.path ?? `/stats/chores/${choreIds[phone.chore]}`
        const png = await takePhone(browser, started.baseURL, cookie, { ...phone, path })
        shots.push(png.toString('base64'))
      }
      const webp = await drawingPage.evaluate(drawPhones, { phones: shots, ...LAYOUT })
      const bytes = Buffer.from(webp, 'base64')
      await writeFile(new URL(file, DOCS_FOLDER), bytes)
      console.log(`docs/${file}: ${Math.round(bytes.length / 1024)} KB`)
    }
  } finally {
    await browser?.close()
    await server?.close()
    // The API stops itself when it loses this line.
    api.disconnect()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
