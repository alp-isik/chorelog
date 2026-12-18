// Measures the built app the way a phone sees it: a 390 x 844 screen and a processor 4 times slower.
// It prints the load (and with --slow-network, the load on Chrome's "Slow 4G"), and the slowest
// frames on a scroll of the chores, the tab changes and a log. Over 17 ms is under 60 frames a second.
//
// Run it with the API on (npm start in backend/) after npm run build: npm run speed [-- --slow-network]
// It logs in as speed-check@test.com in the database of backend/.env, and makes that account and its
// own household the first time, so the logs it adds stay out of the demo household.

import { chromium } from 'playwright-core'
import {
  phoneContext,
  register,
  sendLogIn,
  startHousehold,
  startPreview,
} from '../e2e/app-steps.js'

const EMAIL = 'speed-check@test.com'
const PASSWORD = 'speed-check-1234'
const CPU_SLOWDOWN = 4
// The time for one frame at 60 fps. A slower frame is under 60 fps. On a faster screen (120 Hz), a
// frame of 9 ms or more misses a refresh already, so the count is a floor.
const FRAME_BUDGET_MS = 17
// Chrome DevTools' "Slow 4G" preset.
const SLOW_4G = {
  offline: false,
  latency: 562.5,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
}
const isSlowNetwork = process.argv.includes('--slow-network')

// Records the time between frames, and the frames over 50 ms with their script and render time
// (the Long Animation Frames API), until stopRecording() is called in the page.
function startRecording() {
  const startTime = performance.now()
  window.speedCheck = { frameTimes: [], longFrames: [], isRecording: true, addLongFrames }
  let lastTime = startTime
  function onFrame(now) {
    window.speedCheck.frameTimes.push(now - lastTime)
    lastTime = now
    if (window.speedCheck.isRecording) {
      requestAnimationFrame(onFrame)
    }
  }
  requestAnimationFrame(onFrame)
  function addLongFrames(frames) {
    for (const frame of frames) {
      // The browser can report a frame from before the recording, such as one of the page load.
      if (frame.startTime < startTime) {
        continue
      }
      const scriptMs = frame.scripts.reduce((sum, script) => sum + script.duration, 0)
      // 0 when the frame had no style and layout step.
      let styleAndLayoutMs = 0
      if (frame.styleAndLayoutStart > 0) {
        styleAndLayoutMs = frame.startTime + frame.duration - frame.styleAndLayoutStart
      }
      window.speedCheck.longFrames.push({
        ms: Math.round(frame.duration),
        scriptMs: Math.round(scriptMs),
        styleAndLayoutMs: Math.round(styleAndLayoutMs),
      })
    }
  }
  window.speedCheck.observer = new PerformanceObserver((list) => addLongFrames(list.getEntries()))
  window.speedCheck.observer.observe({ type: 'long-animation-frame' })
}

// The observer stops too, so the next recording does not get its frames. It takes the frames it
// has not reported yet first.
function stopRecording() {
  const { frameTimes, longFrames, observer, addLongFrames } = window.speedCheck
  window.speedCheck.isRecording = false
  addLongFrames(observer.takeRecords())
  observer.disconnect()
  return { frameTimes, longFrames }
}

async function measureFrames(page, action) {
  await page.evaluate(startRecording)
  // Some frames before the action too, so a slow first frame is not the first one.
  await page.waitForTimeout(300)
  await action()
  await page.waitForTimeout(1500)
  const recorded = await page.evaluate(stopRecording)
  // The first time is from the start of the recording, not a frame.
  const frameTimes = recorded.frameTimes.slice(1)
  return {
    slowestFrameMs: Math.round(Math.max(0, ...frameTimes)),
    framesOver17ms: frameTimes.filter((time) => time > FRAME_BUDGET_MS).length,
    longFrames: recorded.longFrames,
  }
}

async function logIn(page) {
  await page.goto('/login')
  await sendLogIn(page, { email: EMAIL, password: PASSWORD })
  return page
    .waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 3000 })
    .then(
      () => true,
      () => false,
    )
}

async function makeAccount(page) {
  await register(page, { name: 'Speed check', email: EMAIL, password: PASSWORD })
  await startHousehold(page, 'Speed check')
  await page.getByRole('button', { name: 'Go to my household' }).click()
}

// The times of a cold load of the chores page, with no files in the cache.
async function measureLoad(page) {
  await page.goto('/')
  await page.getByRole('button', { name: /^Log / }).first().waitFor()
  return page.evaluate(async () => {
    // The chores show now: take the time before the waits below.
    const choresShownMs = Math.round(performance.now())
    // The paint entry can come a moment after the page shows. null when none comes in 5 seconds.
    const paint = await new Promise((resolve) => {
      const observer = new PerformanceObserver((list) => {
        const entry = list.getEntriesByName('first-contentful-paint')[0]
        if (entry) {
          clearTimeout(timer)
          observer.disconnect()
          resolve(entry)
        }
      })
      const timer = setTimeout(() => {
        observer.disconnect()
        resolve(null)
      }, 5000)
      observer.observe({ type: 'paint', buffered: true })
    })
    // The page shows in a fallback font while the web fonts load. A file counts only once it is in,
    // so wait for the fonts that load now (a font file asked for later is not counted).
    await document.fonts.ready
    const files = performance.getEntriesByType('resource')
    const kilobytes = (pattern) =>
      Math.round(
        files
          .filter((file) => pattern.test(file.name))
          .reduce((sum, file) => sum + file.transferSize, 0) / 1024,
      )
    return {
      firstPaintMs: paint === null ? null : Math.round(paint.startTime),
      choresShownMs,
      scriptKB: kilobytes(/\.js$/),
      fontKB: kilobytes(/\.woff2?$/),
      allKB: kilobytes(/./),
      requests: files.map(
        (file) =>
          `${file.name.split('/').pop()} ${Math.round(file.startTime)}-${Math.round(file.responseEnd)} ms`,
      ),
    }
  })
}

async function main() {
  const { server, baseURL } = await startPreview(4173)
  let browser = null
  try {
    browser = await chromium.launch({ channel: 'chrome' })
    await measureAll(browser, baseURL)
  } finally {
    await browser?.close()
    await server.close()
  }
}

async function measureAll(browser, baseURL) {
  const context = await browser.newContext({ ...phoneContext(baseURL), deviceScaleFactor: 3 })
  const page = await context.newPage()
  if (!(await logIn(page))) {
    await makeAccount(page)
  }

  const devTools = await context.newCDPSession(page)
  await devTools.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN })
  await devTools.send('Network.enable')
  await devTools.send('Network.setCacheDisabled', { cacheDisabled: true })
  if (isSlowNetwork) {
    await devTools.send('Network.emulateNetworkConditions', SLOW_4G)
  }
  const load = await measureLoad(page)
  console.log(`Load${isSlowNetwork ? ' on Slow 4G' : ''}, ${CPU_SLOWDOWN}x slower processor:`)
  const { requests, ...times } = load
  console.log(JSON.stringify(times))
  console.log('  ' + requests.join('\n  '))
  await devTools.send('Network.setCacheDisabled', { cacheDisabled: false })

  if (!isSlowNetwork) {
    const scroll = await measureFrames(page, async () => {
      for (let step = 0; step < 20; step++) {
        await page.mouse.wheel(0, 120)
        await page.waitForTimeout(50)
      }
    })
    console.log('Scroll the chores:', JSON.stringify(scroll))
    await page.evaluate(() => window.scrollTo(0, 0))

    for (const tab of ['Household', 'Profile', 'Chores']) {
      const tabLink = page.getByRole('link', { name: tab, exact: true })
      console.log(`Tab ${tab}:`, JSON.stringify(await measureFrames(page, () => tabLink.click())))
    }

    // A chore with no options logs at once, with the message that slides in.
    const choreRow = page
      .locator("button[aria-label^='Log ']:not([aria-expanded]):not([aria-haspopup])")
      .first()
    for (let attempt = 1; attempt <= 3; attempt++) {
      console.log(
        `Log ${attempt}:`,
        JSON.stringify(await measureFrames(page, () => choreRow.click())),
      )
    }
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
