// The app on a computer, with a mouse and a keyboard: the main flows, and what only this face has.

import assert from 'node:assert/strict'
import { COMPUTER, isAt, openTab, placePick, pressAt } from './app-steps.js'
import {
  CHORE,
  DINNER_POINTS,
  isInReach,
  logButton,
  mainFlows,
  shownPoints,
  toldLogged,
} from './main-flows.js'

const scrollY = (page) => page.evaluate(() => window.scrollY)
const scrollTo = (page, top) =>
  page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top)

// The page can be a moment behind the keys, so this waits for the focus.
async function focusIsOn(page, part) {
  const element = await part.elementHandle()
  await page.waitForFunction((one) => document.activeElement === one, element)
}

mainFlows(COMPUTER, ({ step, newPage, owner, member }) => {
  step(
    'the cards of the chores stand in two columns, and Tab reads them left, right',
    async ({ ownerPage }) => {
      await openTab(ownerPage, 'Chores')
      const main = ownerPage.getByRole('main')
      const heading = (name) => main.getByRole('heading', { level: 2, name, exact: true })
      const logOf = (name) => main.getByRole('button', { name: `Log ${name}`, exact: true })
      const left = await heading('Bathroom').boundingBox()
      const right = await heading('Cleaning').boundingBox()
      assert.equal(left.y, right.y, 'the first two cards are not on one line')
      assert.ok(left.x + left.width <= right.x, 'the second card is not at the right')

      await logOf('Clean the shower').focus()
      await ownerPage.keyboard.press('Tab')
      await focusIsOn(ownerPage, main.getByRole('link', { name: /^Clean the sink and mirror/ }))
      await ownerPage.keyboard.press('Tab')
      await ownerPage.keyboard.press('Tab')
      await focusIsOn(ownerPage, logOf('Clean the sink and mirror'))
      // From the end of the left card to the start of the right one.
      await logOf('Descale the kettle').focus()
      await ownerPage.keyboard.press('Tab')
      await focusIsOn(ownerPage, main.getByRole('link', { name: /^Dust/ }))
    },
  )

  step(
    'Enter on the check of a chore logs it, and Enter on Undo takes it back',
    async ({ ownerPage }) => {
      const main = ownerPage.getByRole('main')
      await main.getByRole('button', { name: 'Log Dust' }).focus()
      await ownerPage.keyboard.press('Enter')
      await ownerPage.getByRole('status').filter({ hasText: 'Logged Dust, +3' }).waitFor()
      await main.getByRole('button', { name: 'Undo Dust' }).focus()
      await ownerPage.keyboard.press('Enter')
      await ownerPage.getByRole('status').filter({ hasText: 'Removed Dust, -3' }).waitFor()
      await main.getByRole('button', { name: 'Log Dust' }).waitFor()
    },
  )

  step('the places stay at the side, and All goes on where the list was', async ({ ownerPage }) => {
    const all = placePick(ownerPage, COMPUTER.allPlaces)
    const kitchen = placePick(ownerPage, 'Kitchen')
    await scrollTo(ownerPage, 700)
    const before = await scrollY(ownerPage)
    assert.ok(before > 0, 'the list has nothing to scroll')
    assert.ok(await isInReach(kitchen), 'the places are out of view')

    await kitchen.click()
    assert.ok(await kitchen.getByRole('radio').isChecked())
    assert.equal(await scrollY(ownerPage), 0)
    await logButton(ownerPage).waitFor()
    assert.equal(await ownerPage.getByRole('button', { name: 'Log Walk the dog' }).count(), 0)

    // The pick is still there after the page of a chore.
    await ownerPage.getByRole('link', { name: new RegExp(`^${CHORE}`) }).click()
    await ownerPage.getByRole('heading', { level: 1, name: CHORE }).waitFor()
    await ownerPage.goBack()
    await logButton(ownerPage).waitFor()
    assert.ok(await kitchen.getByRole('radio').isChecked())

    await all.click()
    await ownerPage.getByRole('button', { name: 'Log Walk the dog' }).waitFor()
  })

  step(
    'one click on the dinner note logs, another kind or a dish corrects it, and Undo takes it back',
    async ({ ownerPage }) => {
      const note = ownerPage.getByRole('region', { name: "Tonight's dinner" })
      const kind = (name) => note.getByRole('button', { name, exact: true })
      const start = await shownPoints(ownerPage, owner)
      await openTab(ownerPage, 'Chores')

      await kind('Pasta').click()
      await toldLogged(ownerPage, 'Pasta')
      await note.getByText('You logged Pasta at').waitFor()
      await kind('Pizza').click()
      await note.getByText('You logged Pizza at').waitFor()
      assert.equal(await note.getByText('You logged Pasta').count(), 0)

      // A click on the kind that is logged asks for its dish.
      await kind('Tacos and wraps').click()
      await note.getByText('You logged Tacos and wraps at').waitFor()
      await kind('Tacos and wraps').click()
      await ownerPage
        .getByRole('dialog', { name: 'Tacos and wraps' })
        .getByRole('button', { name: /^Falafel wraps/ })
        .click()
      await note.getByText('You logged Falafel wraps at').waitFor()
      await ownerPage.getByRole('dialog').waitFor({ state: 'detached' })
      assert.equal(await shownPoints(ownerPage, owner), start + DINNER_POINTS)

      await openTab(ownerPage, 'Chores')
      await note.getByRole('button', { name: 'Undo Make dinner' }).click()
      await ownerPage
        .getByRole('status')
        .filter({ hasText: 'Removed Make dinner: Falafel wraps' })
        .waitFor()
      assert.equal(await shownPoints(ownerPage, owner), start)
    },
  )

  step('the notes at the right stay in sight while the list scrolls', async ({ ownerPage }) => {
    await openTab(ownerPage, 'Chores')
    const pizza = ownerPage
      .getByRole('region', { name: "Tonight's dinner" })
      .getByRole('button', { name: 'Pizza' })
    await pizza.waitFor()
    const end = await ownerPage.evaluate(() => document.documentElement.scrollHeight)
    for (const top of [0, 700, end]) {
      await scrollTo(ownerPage, top)
      assert.ok(await isInReach(pizza), `the dinner is out of view, ${top} px down`)
    }
    await scrollTo(ownerPage, 0)
  })

  step(
    'a sheet is a window in the middle: Tab stays in it, and Escape closes it',
    async ({ ownerPage }) => {
      const { width, height } = COMPUTER.screen
      const opener = ownerPage.getByRole('button', { name: `More for ${CHORE}` }).first()
      await opener.focus()
      await ownerPage.keyboard.press('Enter')
      const sheet = ownerPage.getByRole('dialog', { name: CHORE })
      await sheet.waitFor()
      await sheet.evaluate((dialog) =>
        Promise.all(dialog.getAnimations().map((one) => one.finished)),
      )
      const box = await sheet.boundingBox()
      assert.ok(Math.abs(box.x + box.width / 2 - width / 2) <= 1, 'not in the middle of the width')
      assert.ok(
        Math.abs(box.y + box.height / 2 - height / 2) <= 1,
        'not in the middle of the height',
      )

      // More steps than the sheet has: a page behind it that can get the focus would get it.
      const stops = await sheet.locator('button, input, a, select, textarea').count()
      for (let step = 0; step <= stops + 1; step += 1) {
        await ownerPage.keyboard.press('Tab')
        const isBehind = await ownerPage.evaluate(
          () =>
            document.activeElement !== document.body && !document.activeElement.closest('dialog'),
        )
        assert.ok(!isBehind, `Tab ${step + 1} left the sheet`)
      }
      await ownerPage.keyboard.press('Escape')
      await sheet.waitFor({ state: 'detached' })
      await focusIsOn(ownerPage, opener)
    },
  )

  step(
    'a sheet with typed text asks before Escape or a click beside it closes it',
    async ({ ownerPage }) => {
      await ownerPage.getByRole('button', { name: 'Add a chore' }).click()
      const sheet = ownerPage.getByRole('dialog', { name: 'Add a chore' })
      const name = sheet.getByLabel('Name')
      await name.click()
      await ownerPage.keyboard.type('Oil the door')
      await ownerPage.keyboard.press('Escape')
      await sheet.getByText('Throw away what you typed?').waitFor()
      await sheet.getByRole('button', { name: 'Cancel' }).click()
      assert.equal(await name.inputValue(), 'Oil the door')

      await pressAt(ownerPage, 20, 450)
      await sheet.getByRole('button', { name: 'Throw away' }).click()
      await sheet.waitFor({ state: 'detached' })
      assert.equal(await ownerPage.getByRole('button', { name: 'Log Oil the door' }).count(), 0)
    },
  )

  step('in a low window, the button that adds a chore stays in sight', async ({ ownerPage }) => {
    await ownerPage.setViewportSize({ width: 1366, height: 640 })
    await ownerPage.getByRole('button', { name: 'Add a chore' }).click()
    const sheet = ownerPage.getByRole('dialog', { name: 'Add a chore' })
    assert.ok(await isInReach(sheet.getByRole('button', { name: 'Add chore' })))
    await sheet.getByRole('button', { name: 'Close' }).click()
    await sheet.waitFor({ state: 'detached' })
    await ownerPage.setViewportSize(COMPUTER.screen)
  })

  step(
    'in a low window, the last of the places is in reach, and the menu stays over them',
    async ({ ownerPage }) => {
      await ownerPage.setViewportSize({ width: 1366, height: 640 })
      const last = placePick(ownerPage, 'Not done in a while')
      await last.scrollIntoViewIfNeeded()
      assert.ok(await isInReach(last), 'the last place is out of view')
      const menu = ownerPage.getByRole('navigation', { name: 'Main' })
      assert.ok(await isInReach(menu.getByRole('link', { name: 'Chores' })), 'the menu is gone')
      await ownerPage.setViewportSize(COMPUTER.screen)
    },
  )

  step('edit mode on History moves no button, and covers none', async ({ ownerPage }) => {
    await openTab(ownerPage, 'History')
    // Until History is there, the pencil is the one of Chores.
    await ownerPage.getByRole('heading', { level: 1, name: 'History' }).waitFor()
    const pencil = ownerPage.getByRole('button', { name: 'Edit list' })
    const before = await pencil.boundingBox()
    await pencil.click()
    const pencilOff = ownerPage.getByRole('button', { name: 'Stop editing' })
    assert.deepEqual(await pencilOff.boundingBox(), before)
    assert.ok(await isInReach(ownerPage.getByRole('button', { name: /^Switch to/ })))
    await pencilOff.click()
    await openTab(ownerPage, 'Chores')
  })

  step(
    'the chart stands beside the logs, and a click on a name shows only the logs of that person',
    async ({ memberPage }) => {
      await openTab(memberPage, 'History')
      const chart = memberPage.locator('.chart-row').filter({ hasText: '(you)' })
      const log = memberPage.getByRole('listitem').filter({ hasText: 'Make dinner: Falafel wraps' })
      const [left, right] = [await log.boundingBox(), await chart.boundingBox()]
      assert.ok(left.x + left.width <= right.x, 'the chart is not at the right of the logs')
      assert.ok(await isInReach(log), 'the first logs are out of view')

      await memberPage
        .locator('.chart-row')
        .filter({ hasText: owner.name })
        .getByRole('button')
        .click()
      await log.waitFor({ state: 'detached' })
      await memberPage.getByRole('button', { name: 'Show everyone' }).click()
      await log.waitFor()
    },
  )

  step('the race stands beside your streak', async ({ memberPage }) => {
    await openTab(memberPage, 'Points')
    const race = memberPage.getByRole('list', { name: 'Points' })
    const streak = memberPage.getByRole('heading', { name: 'Your streak' })
    const [left, right] = [await race.boundingBox(), await streak.boundingBox()]
    assert.ok(left.x + left.width <= right.x, 'the streak is not at the right of the race')
    assert.ok(await isInReach(streak), 'the streak is out of view')
  })

  step('a person logs in with only the keyboard', async () => {
    const page = await newPage()
    await page.goto('./login')
    await page.getByLabel('Email').focus()
    await page.keyboard.type(member.email)
    await page.keyboard.press('Tab')
    await page.keyboard.type(member.password)
    await page.keyboard.press('Enter')
    await page.waitForURL(isAt('/'))
    await page.context().close()
  })
})
