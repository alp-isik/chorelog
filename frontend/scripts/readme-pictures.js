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
import { COMPUTER, PHONE, startPreview } from '../e2e/app-steps.js'
import { NOW, fillHousehold } from './readme-household.js'

const API_SCRIPT = fileURLToPath(new URL('../../backend/scripts/readmeApi.js', import.meta.url))
const BACKEND_FOLDER = fileURLToPath(new URL('../../backend/', import.meta.url))
const DOCS_FOLDER = new URL('../../docs/', import.meta.url)
const PREVIEW_PORT = 4175

// Each size ends where no words are cut in half. The two of a phone have the same shape, and on the one
// for a sheet, the sheet covers the first heading of the list behind it.
const PHONE_SIZE = { width: 441, height: 976 }
const SHEET_SIZE = { width: 430, height: 952 }
const COMPUTER_SIZE = { width: 1440, height: 1098 }

// Each picture shows its screens side by side. Without a face and a size: a phone. heading: the page's
// h1, so a wrong page stops the run. chore: the page of this chore. taps: the buttons to tap first, for a
// sheet over the page. shows: the words that come after the last tap.
const PICTURES = [
  {
    file: 'computer.webp',
    screens: [
      { path: '/', heading: 'Chores', theme: 'light', face: COMPUTER, size: COMPUTER_SIZE },
    ],
  },
  {
    file: 'screenshot.webp',
    screens: [
      { path: '/', heading: 'Chores', theme: 'light' },
      { path: '/', heading: 'Chores', theme: 'dark' },
    ],
  },
  {
    file: 'household.webp',
    screens: [
      { path: '/points', heading: 'Points', theme: 'light' },
      { path: '/people', heading: 'People', theme: 'dark' },
    ],
  },
  {
    file: 'stats.webp',
    screens: [
      { path: '/history/rooms', heading: 'Rooms', theme: 'light' },
      { chore: 'Make dinner', heading: 'Make dinner', theme: 'dark' },
    ],
  },
  // Last: the tap on Pasta logs it, and the other pictures must not have that log.
  {
    file: 'dinner.webp',
    screens: [
      { path: '/', heading: 'Chores', theme: 'light', size: SHEET_SIZE, taps: ['Log Make dinner'] },
      {
        path: '/',
        heading: 'Chores',
        theme: 'dark',
        size: SHEET_SIZE,
        taps: ['Log Make dinner', 'Pasta, open'],
        shows: 'You logged Pasta',
      },
    ],
  },
]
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

// Runs in the page. True when nothing fades in any more, such as the message after a log. The ring of
// Undo runs for 8 seconds: that one may go on.
function fadesAreDone() {
  return document
    .getAnimations()
    .every(({ playState, effect }) => playState !== 'running' || effect.getTiming().duration > 1000)
}

// The page as a phone or a computer shows it, as a PNG.
async function takeScreen(browser, baseURL, cookie, screen) {
  const { path, heading, theme, face = PHONE, size = PHONE_SIZE, taps = [], shows } = screen
  const context = await browser.newContext({
    ...face.context(baseURL),
    viewport: size,
    deviceScaleFactor: SCALE,
    colorScheme: theme,
    reducedMotion: 'reduce',
    locale: 'en-GB',
  })
  await context.clock.setFixedTime(NOW)
  const [name, value] = cookie.split('=')
  await context.addCookies([{ name, value, url: `${baseURL}/api` }])
  // The mark that this browser has a login (src/auth/loginMark.js).
  await context.addInitScript(() => localStorage.setItem('chorelog.login', 'pictures'))
  const page = await context.newPage()
  await page.goto(path, { waitUntil: 'networkidle' })
  await page.getByRole('heading', { level: 1, name: heading }).waitFor()
  await page.getByText('Loading').waitFor({ state: 'detached' })
  for (const button of taps) {
    // "Your usual" and the category can both show the chore: either button opens its sheet.
    await page.getByRole('button', { name: button, exact: true }).first().click()
  }
  if (shows) {
    await page.getByText(shows).waitFor()
  }
  await page.waitForFunction(paintingsShow)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(fadesAreDone)
  const png = await page.screenshot()
  await context.close()
  return png
}

// Runs in the page. Draws the screens next to each other, with round corners, a thin grey line so a
// light one shows on a white page and a dark one on a dark page, and nothing behind them.
async function drawScreens({ screens, gap, corner, line, quality }) {
  const images = await Promise.all(
    screens.map(async (base64) => {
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

    for (const { file, screens } of PICTURES) {
      const shots = []
      for (const screen of screens) {
        const path = screen.path ?? `/history/chores/${choreIds[screen.chore]}`
        const png = await takeScreen(browser, started.baseURL, cookie, { ...screen, path })
        shots.push(png.toString('base64'))
      }
      const webp = await drawingPage.evaluate(drawScreens, { screens: shots, ...LAYOUT })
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
