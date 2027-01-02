// The app on a phone, with touch: the main flows, and what only this face has.

import assert from 'node:assert/strict'
import {
  APP_URL,
  openTab,
  PHONE,
  placePick,
  press,
  pressAt,
  waitOutSecondTap,
} from './app-steps.js'
import { CHORE, mainFlows } from './main-flows.js'

mainFlows(PHONE, ({ step, newPage }) => {
  // How far the part is from the tab bar at the bottom. Under 0, the bar covers it.
  function roomOverTabs(page, part) {
    return part.evaluate((element) => {
      const bar = document.querySelector('nav').getBoundingClientRect()
      return bar.top - element.getBoundingClientRect().bottom
    })
  }

  step('the form of a log on History opens over the tab bar', async ({ memberPage }) => {
    // A low screen, with the pencil at a few heights over the bar.
    await memberPage.setViewportSize({ width: 320, height: 520 })
    await openTab(memberPage, 'History')
    await press(memberPage.getByRole('button', { name: 'Edit list' }))
    const pencil = memberPage.getByRole('button', { name: /^Change Make dinner: Falafel wraps by/ })
    const cancel = memberPage.getByRole('button', { name: 'Cancel' })
    await pencil.waitFor()
    for (const height of [120, 80, 40, 4]) {
      const move = height - (await roomOverTabs(memberPage, pencil))
      await memberPage.evaluate((distance) => window.scrollBy(0, distance), move)
      await press(pencil)
      await cancel.waitFor()
      const room = await roomOverTabs(memberPage, cancel)
      assert.ok(room >= 0, `the tab bar covers the buttons, ${height} px over it`)
      await press(cancel)
      await waitOutSecondTap(memberPage)
    }
    await press(memberPage.getByRole('button', { name: 'Stop editing' }))
    await memberPage.setViewportSize(PHONE.screen)
  })

  step('a person picked in edit mode stays picked after Back', async ({ memberPage }) => {
    await openTab(memberPage, 'Points')
    await openTab(memberPage, 'History')
    await press(memberPage.getByRole('button', { name: 'Edit list' }))
    await memberPage.getByRole('button', { name: 'Stop editing' }).waitFor()
    const you = memberPage.locator('.chart-row').filter({ hasText: '(you)' })
    await press(you.getByRole('button'))
    const everyone = memberPage.getByRole('button', { name: 'Show everyone' })
    await everyone.waitFor()
    await memberPage.goBack()
    await memberPage.getByRole('button', { name: 'Edit list' }).waitFor()
    await everyone.waitFor()
    // The next one leaves the page.
    await memberPage.goBack()
    await memberPage.getByRole('heading', { level: 1, name: 'Points' }).waitFor()
  })

  step(
    'the tab bar stays at the bottom, and a sheet comes from there, as wide as the screen',
    async ({ ownerPage }) => {
      const { width, height } = PHONE.screen
      const bar = ownerPage.getByRole('navigation', { name: 'Main' })
      const bottomOf = async (part) => {
        const box = await part.boundingBox()
        return box.y + box.height
      }
      await openTab(ownerPage, 'Chores')
      assert.equal(await bottomOf(bar), height)
      await ownerPage.evaluate(() => window.scrollTo({ top: 700, behavior: 'instant' }))
      assert.equal(await bottomOf(bar), height)

      await waitOutSecondTap(ownerPage)
      await ownerPage.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
      await press(ownerPage.getByRole('button', { name: `More for ${CHORE}` }).first())
      const sheet = ownerPage.getByRole('dialog', { name: CHORE })
      await sheet.waitFor()
      await sheet.evaluate((dialog) =>
        Promise.all(dialog.getAnimations().map((one) => one.finished)),
      )
      const box = await sheet.boundingBox()
      assert.deepEqual([box.x, box.width, box.y + box.height], [0, width, height])
      // A tap on the page behind it closes it.
      await waitOutSecondTap(ownerPage)
      await pressAt(ownerPage, width / 2, 20)
      await sheet.waitFor({ state: 'detached' })
      await waitOutSecondTap(ownerPage)
    },
  )

  step('no script can read the login', async ({ memberPage }) => {
    const cookies = await memberPage.context().cookies(APP_URL + '/api')
    const {
      value: token,
      httpOnly,
      sameSite,
    } = cookies.find(({ name }) => name === 'chorelog_login')
    assert.deepEqual({ httpOnly, sameSite }, { httpOnly: true, sameSite: 'Strict' })
    const readable = await memberPage.evaluate(() => document.cookie + JSON.stringify(localStorage))
    assert.ok(!readable.includes(token), 'a script on the page can read the login')
  })

  // 3, not 4: the places and the bar over the full note have a line of their own (docs/decisions.md).
  step(
    '3 chores show on Chores without a scroll, also with the bars of the browser',
    async ({ ownerPage }) => {
      await ownerPage.setViewportSize({ width: 390, height: 664 })
      // On day 1 to 3 of a month, the meal for yesterday makes a winner of last month. That line
      // comes only then, and here it would stand next to the tip for a new person.
      const winners = '**/api/household/winners'
      await ownerPage.route(winners, (route) => route.fulfill({ json: { months: [] } }))
      await ownerPage.goto('./')
      const row = ownerPage.getByRole('listitem').filter({ hasText: CHORE }).first()
      const { height } = await row.boundingBox()
      const first = await ownerPage.locator('main li').first().boundingBox()
      const bar = await ownerPage.getByRole('navigation', { name: 'Main' }).boundingBox()
      // The tab bar may cover the empty edge of the last row.
      const covered = first.y + 3 * height - bar.y
      assert.ok(covered <= 8, `the tab bar covers ${covered} px of the 3rd chore`)
      await ownerPage.unroute(winners)
      await ownerPage.setViewportSize(PHONE.screen)
    },
  )

  // jsdom draws nothing, so the tests of the app can't see this.
  step(
    'in Time off, Save is in sight after a tap, and no day is under it, on every phone',
    async ({ memberPage }) => {
      const page = await newPage({ storageState: await memberPage.context().storageState() })
      const screens = [
        { width: 320, height: 568, text: '100%' },
        { width: 320, height: 568, text: '200%' },
        { width: 568, height: 320, text: '100%' },
      ]
      for (const { width, height, text } of screens) {
        const screen = `${width} x ${height}, text ${text}`
        await page.setViewportSize({ width, height })
        await page.goto('./people')
        await page.evaluate((size) => (document.documentElement.style.fontSize = size), text)
        await press(page.getByRole('button', { name: 'Time off' }))
        await waitOutSecondTap(page)
        const days = page.locator('.calendar-day')
        const save = page.getByRole('button', { name: /^Save/ })
        for (const day of [days.first(), days.last()]) {
          await day.scrollIntoViewIfNeeded()
          const before = await day.boundingBox()
          await press(day)
          const box = await save.boundingBox()
          const isInSight = await save.evaluate((button) => {
            const { left, right, top, bottom } = button.getBoundingClientRect()
            const x = (left + right) / 2
            return [top + 2, bottom - 2].every((y) => document.elementFromPoint(x, y) === button)
          })
          assert.ok(isInSight, `${screen}: Save is out of sight`)
          const after = await day.boundingBox()
          assert.equal(after.y, before.y, `${screen}: the day moved`)
          assert.ok(after.y + after.height <= box.y, `${screen}: the day is under Save`)
        }
      }
      await page.context().close()
    },
  )

  // A finger that goes down at the right of the screen, on the height of the part, and moves left.
  async function swipeLeft(page, part) {
    const box = await part.boundingBox()
    const y = box.y + box.height / 2
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    await touch('touchStart', [{ x: 340, y }])
    for (let x = 320; x >= 40; x -= 20) {
      await touch('touchMove', [{ x, y }])
    }
    await touch('touchEnd', [])
    await cdp.detach()
  }

  // True when the row of places shows the whole one.
  async function showsWhole(page, choice) {
    const { x, width } = await choice.boundingBox()
    return x >= 0 && x + width <= page.viewportSize().width
  }

  step(
    'swipes bring the last place of the row into view, and it is there again after Back',
    async ({ ownerPage }) => {
      const last = placePick(ownerPage, 'Other')
      assert.ok(!(await showsWhole(ownerPage, last)), 'the row has nothing to swipe to')
      for (let swipes = 0; swipes < 6 && !(await showsWhole(ownerPage, last)); swipes += 1) {
        await swipeLeft(ownerPage, last)
      }
      assert.ok(await showsWhole(ownerPage, last), '6 swipes do not bring the last place into view')
      await press(last)
      const chore = ownerPage.getByRole('link', { name: /^Fix something/ })
      await chore.waitFor()
      assert.equal(await ownerPage.getByRole('button', { name: `Log ${CHORE}` }).count(), 0)

      await waitOutSecondTap(ownerPage)
      await press(chore)
      await ownerPage.getByRole('heading', { level: 1, name: 'Fix something' }).waitFor()
      await ownerPage.goBack()
      await last.waitFor()
      assert.ok(await showsWhole(ownerPage, last), 'the picked place is out of view')
      assert.ok(await last.getByRole('radio').isChecked())
    },
  )

  const scrollOf = (page) => page.evaluate(() => window.scrollY)

  // True when a tap in the middle of the part is for the part.
  function isOnTop(part) {
    return part.evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect()
      return element.contains(document.elementFromPoint(x + width / 2, y + height / 2))
    })
  }

  step("the phone's Back closes the search, and stays on Chores", async ({ ownerPage }) => {
    await openTab(ownerPage, 'Points')
    await openTab(ownerPage, 'Chores')
    await press(ownerPage.getByRole('button', { name: 'Search chores' }))
    const field = ownerPage.getByRole('searchbox', { name: 'Search chores' })
    await field.fill('tidy')
    await ownerPage.goBack()
    await field.waitFor({ state: 'detached' })
    await ownerPage.getByRole('heading', { level: 1, name: 'Chores' }).waitFor()
    // The next one leaves the page.
    await ownerPage.goBack()
    await ownerPage.getByRole('heading', { level: 1, name: 'Points' }).waitFor()
    await openTab(ownerPage, 'Chores')
  })

  step(
    'far down in edit mode the pencil is in reach, and the list holds still when it ends',
    async ({ ownerPage }) => {
      const stop = ownerPage.getByRole('button', { name: 'Stop editing' })
      const waysOut = [() => pressPart(stop), () => ownerPage.goBack()]
      for (const leave of waysOut) {
        await ownerPage.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
        await waitOutSecondTap(ownerPage)
        await press(ownerPage.getByRole('button', { name: 'Edit list' }))
        await stop.waitFor()
        await ownerPage.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }))
        await waitOutSecondTap(ownerPage)
        assert.ok(await isOnTop(stop), 'the row of places covers the pencil')
        await leave()
        await stop.waitFor({ state: 'detached' })
        // The browser scrolls a moment after a step back.
        await waitOutSecondTap(ownerPage)
        const scrollY = await scrollOf(ownerPage)
        assert.ok(scrollY > 600, `the list went from 900 to ${scrollY} px`)
      }
      await ownerPage.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    },
  )

  // Not with press(), which scrolls a covered part into view first.
  async function pressPart(part) {
    const { x, y, width, height } = await part.boundingBox()
    await pressAt(part.page(), x + width / 2, y + height / 2)
  }

  step('the tab bar stays over the row of places on a low screen', async ({ ownerPage }) => {
    const middleOf = async (part) => {
      const { y, height } = await part.boundingBox()
      return y + height / 2
    }
    const row = ownerPage.locator('.place-picker')
    const tab = ownerPage.getByRole('link', { name: 'History', exact: true })
    await ownerPage.setViewportSize({ width: 320, height: 568 })
    // As high as puts the tabs right on the row.
    const height = Math.round((await middleOf(row)) + 568 - (await middleOf(tab)))
    await ownerPage.setViewportSize({ width: 320, height })
    assert.ok(Math.abs((await middleOf(row)) - (await middleOf(tab))) < 2, 'the row is elsewhere')
    assert.ok(await isOnTop(tab), 'the row of places covers the tab bar')
    await ownerPage.setViewportSize(PHONE.screen)
  })

  step('the places stay at the top, and All goes on where the list was', async ({ ownerPage }) => {
    const scrollY = () => ownerPage.evaluate(() => window.scrollY)
    await press(placePick(ownerPage, 'All'))
    await ownerPage.evaluate(() => window.scrollTo({ top: 700, behavior: 'instant' }))
    const before = await scrollY()
    const { y } = await placePick(ownerPage, 'All').boundingBox()
    assert.ok(y >= 0 && y < 60, `the row stands at ${y} px`)

    await press(placePick(ownerPage, 'Kitchen'))
    assert.equal(
      (await placePick(ownerPage, 'All').boundingBox()).y,
      y,
      'the row moved with the pick',
    )
    const first = await ownerPage.locator('main li').first().boundingBox()
    assert.ok(first.y >= y + 44 && first.y < y + 144, `the first chore stands at ${first.y} px`)

    await waitOutSecondTap(ownerPage)
    await press(placePick(ownerPage, 'All'))
    assert.equal(await scrollY(), before)
  })
})
