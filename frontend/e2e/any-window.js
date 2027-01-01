// What is the same in every window, so it runs once, on a phone. It needs no account, only the app:
// npm run test:flows runs it too.

import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright-core'
import { APP_URL, openFace, PHONE, press } from './app-steps.js'

let browser

before(async () => {
  browser = await chromium.launch({ channel: 'chrome' })
})

after(() => browser?.close())

for (const [system, saved] of [
  ['dark', null],
  ['light', 'dark'],
]) {
  test(`a ${system} system, saved mode ${saved}: the page is dark before any style is there`, async () => {
    const page = await openFace(browser, PHONE, APP_URL, { colorScheme: system })
    await page.addInitScript(
      (theme) => theme && localStorage.setItem('chorelog.theme', theme),
      saved,
    )
    await page.route('**/assets/**', (route) => route.abort())
    await page.goto('./login')
    const color = await page.evaluate(
      () => getComputedStyle(document.documentElement).backgroundColor,
    )
    assert.equal(color, 'rgb(18, 22, 29)')
    await page.context().close()
  })
}

test('an old link for a new password gives the way to a new one, and the privacy page opens', async () => {
  const page = await openFace(browser, PHONE, APP_URL)
  await page.goto('./new-password#an-old-token')
  await page.getByRole('heading', { name: 'This link does not work any more' }).waitFor()
  await press(page.getByRole('link', { name: 'Send me a new link' }))
  await page.getByRole('heading', { name: 'Forgot your password?' }).waitFor()

  await page.goto('./register')
  const [privacy] = await Promise.all([
    page.context().waitForEvent('page'),
    press(page.getByRole('link', { name: 'What ChoreLog stores about you' })),
  ])
  await privacy.getByRole('heading', { name: 'For how long' }).waitFor()
  // The arrow closes the new tab, and the form is still there in the first one.
  await Promise.all([
    privacy.waitForEvent('close'),
    press(privacy.getByRole('link', { name: 'Back to Make an account' })),
  ])
  await page.getByRole('button', { name: 'Make an account' }).waitFor()
})
