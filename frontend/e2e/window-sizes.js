// The layout by the size of the window, in Chrome: the plain page on a phone and in a small window, and
// the card beside a picture on a computer. jsdom draws nothing, so the tests of the app can't see it. It
// needs no account, only the app:
// npm run test:flows runs it too. For another address than http://localhost:3000, set APP_URL.

import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright-core'
import { APP_URL, COMPUTER, phoneContext } from './app-steps.js'

const DESKTOP = COMPUTER.context(APP_URL)

let browser

before(async () => {
  browser = await chromium.launch({ channel: 'chrome' })
})

after(() => browser?.close())

// The page on what is stored: long, and open for everyone.
async function openLongPage(options) {
  const context = await browser.newContext(options)
  const page = await context.newPage()
  await page.goto('./privacy')
  await page.getByRole('heading', { level: 1 }).waitFor()
  return page
}

const PLAIN = {
  'a phone': phoneContext(APP_URL),
  'a phone on its side': { ...phoneContext(APP_URL), viewport: { width: 844, height: 390 } },
  'a tablet': { ...phoneContext(APP_URL), viewport: { width: 820, height: 1180 } },
  'a narrow window': { ...DESKTOP, viewport: { width: 1023, height: 900 } },
}

for (const [name, options] of Object.entries(PLAIN)) {
  test(`${name} gets the plain page, from the top edge of the screen`, async () => {
    const page = await openLongPage(options)
    assert.equal(await page.locator('.board-side').count(), 0)
    assert.equal((await page.locator('main').boundingBox()).y, 0)
  })
}

test('the paper covers a page that is shorter than the screen', async () => {
  const context = await browser.newContext(phoneContext(APP_URL))
  const page = await context.newPage()
  await page.goto('./forgot-password')
  await page.getByRole('heading', { level: 1 }).waitFor()
  const paper = await page.evaluate(
    () => getComputedStyle(document.documentElement).backgroundImage,
  )
  assert.match(paper, /svg/)
})

test('the page does not show under the status bar of a phone', async () => {
  const page = await openLongPage(PLAIN['a phone'])
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59 } })
  await page.waitForFunction(() => document.querySelector('main').getBoundingClientRect().y === 59)
  await page.evaluate(() => window.scrollTo(0, 400))
  const covered = await page.evaluate(() =>
    [0, 30, 58, 60].map((y) => document.elementFromPoint(window.innerWidth / 2, y).tagName),
  )
  // The cover is a part of the body, and the page goes on right under it.
  assert.deepEqual(covered.slice(0, 3), ['BODY', 'BODY', 'BODY'])
  assert.notEqual(covered[3], 'BODY')
})

test('on a phone on its side, the logo and the heading share one row', async () => {
  const page = await openLongPage(PLAIN['a phone on its side'])
  const middle = async (part) => {
    const box = await part.boundingBox()
    return box.y + box.height / 2
  }
  const logo = await middle(page.locator('.app-header img'))
  const heading = await middle(page.getByRole('heading', { level: 1 }))
  assert.ok(Math.abs(logo - heading) < 6, `the logo is at ${logo}, the heading at ${heading}`)
})

const WIDE = {
  'a computer': DESKTOP,
  'the smallest wide window': { ...DESKTOP, viewport: { width: 1024, height: 768 } },
  'a low wide window': { ...DESKTOP, viewport: { width: 1280, height: 420 } },
  'a tablet on its side': { ...phoneContext(APP_URL), viewport: { width: 1366, height: 1024 } },
  'high contrast': { ...DESKTOP, forcedColors: 'active' },
}

for (const [name, options] of Object.entries(WIDE)) {
  test(`${name} gets the name and a picture beside the page, with nothing cut off`, async () => {
    const page = await openLongPage(options)
    const side = await page.locator('.board-side').boundingBox()
    const main = await page.locator('main').boundingBox()
    const toggle = await page.getByRole('button', { name: /^Switch to/ }).boundingBox()
    const { width } = options.viewport
    assert.ok(side.x >= 0 && side.x + side.width <= main.x, 'the picture is left of the page')
    assert.ok(main.x + main.width <= width, 'the page ends in the window')
    assert.ok(toggle.y + toggle.height <= main.y, 'the light button stands over the page')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
  })
}

test('a line of the privacy page is never too long to read', async () => {
  const page = await openLongPage({ ...DESKTOP, viewport: { width: 1920, height: 1080 } })
  const rem = 16
  const line = await page.locator('main li').first().boundingBox()
  assert.ok(line.width <= 34 * rem, `a line is ${line.width}px wide`)
})

test('the page changes with the window, and keeps what was typed', async () => {
  const context = await browser.newContext(DESKTOP)
  const page = await context.newPage()
  await page.goto('./login')
  await page.getByLabel('Email').fill('nora@example.com')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('.board-side').waitFor({ state: 'detached' })
  assert.equal(await page.getByLabel('Email').inputValue(), 'nora@example.com')
})
