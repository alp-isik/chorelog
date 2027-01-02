// What a person does in the app, in Chrome: an owner and a member make an account, share a household,
// log chores and delete their accounts. At the end, a visitor opens a trial and makes an account in it.
// The same list runs on both faces of the app: phone.js with touch, computer.js with a mouse. Each has
// its own household, so both run at the same time, and the name of a test starts with its face.
//
// Run it after npm run build, with the API started after that build (npm start in backend/):
// npm run test:flows, or test:flows:phone or test:flows:computer for one of them.
// It opens the app from the API, as on the live site, so the security headers count too. For
// another address than http://localhost:3000, set APP_URL.
// Each face makes 3 new accounts (flow-owner-<face>-<time>, and the same for member and visitor) and
// deletes them at the end.
// The app archives a deleted account, so each face leaves 3 archived accounts, and no household.
// The limits of the API: docs/setup.md, "Tests and checks".

import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright-core'
import {
  APP_URL,
  cookieOf,
  isAt,
  leaveInvitePage,
  openFace,
  openStartForm,
  openTab,
  placePick,
  placeWord,
  press,
  pressAt,
  register,
  sendLogIn,
  skipRooms,
  startHousehold,
  waitOutSecondTap,
} from './app-steps.js'

const PASSWORD = 'flow-check-1234'
// A starter chore: 2 points at medium priority (x2), so one log is worth 4 points
// (backend/data/choreLists.js).
export const CHORE = 'Tidy the kitchen'
const CHORE_POINTS = 4
// Make dinner: 3 points at medium priority.
export const DINNER_POINTS = 6
// 8 capital letters and digits (CODE_LENGTH and CODE_LETTERS in backend/utils/inviteCode.js).
const INVITE_CODE = /^[A-Z0-9]{8}$/

function pointsRow(page, person) {
  return page
    .getByRole('list', { name: 'Points' })
    .getByRole('listitem')
    .filter({ hasText: person.name })
}

async function openPeople(page) {
  await openTab(page, 'People')
  await page.getByRole('heading', { level: 1, name: 'People' }).waitFor()
}

// The points of a member, as the Points page shows them.
export async function shownPoints(page, person) {
  await openTab(page, 'Points')
  const text = await pointsRow(page, person).textContent()
  return Number(text.match(/(\d+) pts/)[1])
}

// Both chore lists ("Your usual" and the category) can show the chore: either button logs it.
export function logButton(page) {
  return page.getByRole('button', { name: `Log ${CHORE}` }).first()
}

// The colors of a round check, with two colors of the app in the same form to compare them.
function checkColors(button) {
  return button.evaluate((element) => {
    const probe = document.body.appendChild(document.createElement('i'))
    const named = (name) => {
      probe.style.color = `var(--color-${name})`
      return getComputedStyle(probe).color
    }
    const { borderTopColor: ring, color: check, backgroundColor: fill } = getComputedStyle(element)
    const colors = { ring, check, fill, muted: named('muted'), marker: named('marker') }
    probe.remove()
    return colors
  })
}

// The log sheet of "Make dinner", with one of its kinds open.
export async function openKind(page, kind) {
  await openTab(page, 'Chores')
  await press(page.getByRole('button', { name: 'Log Make dinner' }).first())
  await waitOutSecondTap(page)
  await press(page.getByRole('button', { name: `${kind}, open` }))
  await waitOutSecondTap(page)
  return page.getByRole('dialog', { name: kind })
}

export function toldLogged(page, name) {
  return page
    .getByRole('status')
    .filter({ hasText: `Logged Make dinner: ${name}, +${DINNER_POINTS}` })
    .waitFor()
}

// True when a finger can tap the middle of the part: it is on the screen, and nothing is over it.
export function isInReach(part) {
  return part.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return element.contains(document.elementFromPoint(x + width / 2, y + height / 2))
  })
}

// warning: a part of what the person reads before the press.
async function deleteAccount(page, warning) {
  await openTab(page, 'People')
  await press(page.getByRole('link', { name: 'Settings' }))
  await press(page.getByRole('button', { name: 'Delete account' }))
  await page.getByText(warning).waitFor()
  await page.getByLabel('Current password').fill(PASSWORD)
  await waitOutSecondTap(page)
  await press(page.getByRole('button', { name: 'Delete my account' }))
  await page.waitForURL(isAt('/login'))
}

// A run that fails halfway leaves its accounts. This deletes them through the API. A 401 at login
// means the account is gone already.
async function deleteLeftAccount(person) {
  const login = await fetch(APP_URL + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: person.email, password: PASSWORD }),
  })
  if (login.status === 401) {
    return
  }
  if (!login.ok) {
    console.warn(`Could not log in as ${person.email} to delete it: ${login.status}`)
    return
  }
  const deleted = await fetch(APP_URL + '/api/auth/me', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: cookieOf(login) },
    body: JSON.stringify({ currentPassword: PASSWORD, deletesHousehold: true }),
  })
  if (!deleted.ok) {
    console.warn(`Could not delete ${person.email}: ${deleted.status}`)
  }
}

// face: PHONE or COMPUTER. ownFlows: adds the tests that only this face has. It gets step, and the people.
// They run in the shared household, after a few logs. The owner has no log of today there, and
// the member has one dinner of today, "Falafel wraps". A test leaves the logs as it found them.
export function mainFlows(face, ownFlows) {
  const RUN = Date.now()
  const person = (role) => ({
    name: `${role} ${RUN % 100000}`,
    email: `flow-${role.toLowerCase()}-${face.name}-${RUN}@test.com`,
    password: PASSWORD,
  })
  const OWNER = person('Owner')
  const MEMBER = person('Member')
  const VISITOR = person('Visitor')
  const HOUSEHOLD_NAME = `Flow ${face.name} ${RUN % 100000}`

  // The tests run in order and share these: each one goes on from where the one before stopped.
  let browser
  let inviteCode
  const pages = {}
  // What the security policy of the API (backend/app.js) blocked, in the words of Chrome.
  const blockedByPolicy = []
  // The API answered "Too many requests": a page then waits for data that does not come.
  let isOverLimit = false

  // more: other options of its context.
  async function newPage(more) {
    const page = await openFace(browser, face, APP_URL, more)
    page.on('console', (message) => {
      if (message.text().includes('Content Security Policy')) {
        blockedByPolicy.push(message.text())
      }
    })
    page.on('response', (response) => {
      isOverLimit ||= response.status() === 429
    })
    return page
  }

  // The tests go on from each other. After a failed one, the rest are skipped, so they do not each
  // wait out a timeout and hide the first error.
  let failedTest = null

  function step(name, run) {
    test(`${face.name}: ${name}`, async (t) => {
      if (failedTest !== null) {
        t.skip(`"${failedTest}" failed`)
        return
      }
      try {
        await run(pages)
      } catch (error) {
        failedTest = name
        if (isOverLimit) {
          throw new Error(
            'The API got too many requests from here: docs/setup.md, "Tests and checks".',
            {
              cause: error,
            },
          )
        }
        throw error
      }
    })
  }

  before(async () => {
    const answer = await fetch(APP_URL).catch(() => null)
    if (answer === null || !answer.ok) {
      throw new Error(
        `No app at ${APP_URL}. Run npm run build, then start the API: npm start in backend/.`,
      )
    }
    browser = await chromium.launch({ channel: 'chrome' })
    pages.ownerPage = await newPage()
    pages.memberPage = await newPage()
  })

  after(async () => {
    try {
      if (browser) {
        // The member goes first: an owner with others in the household cannot delete the account.
        await deleteLeftAccount(MEMBER)
        await deleteLeftAccount(OWNER)
        await deleteLeftAccount(VISITOR)
      }
    } finally {
      await browser?.close()
    }
  })

  step('an owner registers, starts a household and gets an invite code', async ({ ownerPage }) => {
    await register(ownerPage, OWNER)
    await openStartForm(ownerPage)
    await press(ownerPage.getByText('Dog', { exact: true }))
    await startHousehold(ownerPage, HOUSEHOLD_NAME)
    await skipRooms(ownerPage)
    inviteCode = await ownerPage.getByText(INVITE_CODE).textContent()

    await leaveInvitePage(ownerPage)
    await ownerPage.waitForURL(isAt('/'))
    await logButton(ownerPage).waitFor()
    await ownerPage.getByRole('button', { name: 'Log Walk the dog' }).waitFor()
  })

  step(
    'a new invite link replaces the old one and still waits for Join',
    async ({ ownerPage, memberPage }) => {
      // A stand-in for the phone's share menu keeps what "Share invite" sends. The sheet asks for it
      // when it opens.
      await ownerPage.evaluate(() => {
        navigator.share = async (data) => {
          window.sharedInvite = data
        }
      })
      await openPeople(ownerPage)
      await press(ownerPage.getByRole('button', { name: 'Invite someone' }))
      const oldCode = inviteCode
      const oldLink = `${APP_URL}/start?code=${oldCode}`
      await ownerPage.getByText(oldCode, { exact: true }).waitFor()

      const renew = ownerPage.getByRole('button', { name: 'Make a new code' })
      await press(renew)
      // The same words on the question, on about the same spot.
      await waitOutSecondTap(ownerPage)
      await press(renew)
      await ownerPage.getByText(oldCode, { exact: true }).waitFor({ state: 'detached' })
      inviteCode = await ownerPage.getByText(INVITE_CODE).textContent()
      assert.notEqual(inviteCode, oldCode)
      await waitOutSecondTap(ownerPage)
      const newLink = `${APP_URL}/start?code=${inviteCode}`

      await press(ownerPage.getByRole('button', { name: 'Share invite' }))
      const shared = await ownerPage.waitForFunction(() => window.sharedInvite)
      assert.equal((await shared.jsonValue()).url, newLink)
      await press(ownerPage.getByRole('button', { name: 'Close' }))
      await waitOutSecondTap(ownerPage)
      await openTab(ownerPage, 'Chores')

      // Without an account, the link shows whose household it is, over the form for a new account.
      await memberPage.goto(newLink)
      await memberPage.getByText(`You are invited to ${HOUSEHOLD_NAME}`).waitFor()
      await memberPage.getByRole('heading', { name: 'Make an account' }).waitFor()

      await register(memberPage, MEMBER)
      const field = memberPage.getByLabel('Invite code')
      await memberPage.goto(oldLink)
      assert.equal(await field.inputValue(), oldCode)
      await press(memberPage.getByRole('button', { name: 'Join household' }))
      await memberPage
        .getByRole('alert')
        .filter({ hasText: 'No household has this invite code.' })
        .waitFor()

      let joins = 0
      memberPage.on('request', (request) => {
        if (request.url().endsWith('/api/household/join')) {
          joins += 1
        }
      })
      await memberPage.goto(newLink)
      assert.equal(await field.inputValue(), inviteCode)
      assert.equal(joins, 0)
    },
  )

  step('a second person joins the household with the invite code', async ({ memberPage }) => {
    // A person can also enter the code by hand.
    await memberPage.getByLabel('Invite code').clear()
    await memberPage.getByLabel('Invite code').fill(inviteCode)
    await press(memberPage.getByRole('button', { name: 'Join household' }))
    await memberPage.waitForURL(isAt('/'))
    await memberPage
      .getByRole('status')
      .filter({ hasText: `You joined ${HOUSEHOLD_NAME}.` })
      .waitFor()

    await openTab(memberPage, 'Points')
    await pointsRow(memberPage, OWNER).waitFor()
    await pointsRow(memberPage, MEMBER).waitFor()
    await openPeople(memberPage)
    const people = memberPage.getByRole('list', { name: 'At home' }).getByRole('listitem')
    await people.filter({ hasText: `${OWNER.name}Owner` }).waitFor()
    const you = memberPage.getByRole('region', { name: 'You' })
    await you.filter({ hasText: `${MEMBER.name} (you)Member` }).waitFor()
    assert.equal(await people.count(), 1)
    await memberPage.getByText(`To invite someone, ask ${OWNER.name}.`).waitFor()
    assert.equal(await memberPage.getByRole('button', { name: 'Invite someone' }).count(), 0)
    assert.equal(await memberPage.getByRole('button', { name: /^Manage/ }).count(), 0)
  })

  step('a log adds its points, and Undo takes them back', async ({ ownerPage }) => {
    // Grey while it is open, away from the mouse. Only a logged one is filled in blue.
    await ownerPage.mouse.move(0, 0)
    const open = await checkColors(logButton(ownerPage))
    assert.equal(open.ring, open.muted)
    assert.equal(open.check, open.muted)
    await press(logButton(ownerPage))
    await ownerPage
      .getByRole('status')
      .filter({ hasText: `Logged ${CHORE}, +${CHORE_POINTS}` })
      .waitFor()
    const logged = await checkColors(logButton(ownerPage))
    assert.equal(logged.fill, logged.marker)
    assert.equal(await shownPoints(ownerPage, OWNER), CHORE_POINTS)

    await openTab(ownerPage, 'Chores')
    await press(logButton(ownerPage))
    await press(ownerPage.getByRole('button', { name: `Undo ${CHORE}` }))
    await ownerPage
      .getByRole('status')
      .filter({ hasText: `Removed ${CHORE}` })
      .waitFor()
    assert.equal(await shownPoints(ownerPage, OWNER), CHORE_POINTS)

    // Their sheet has the streak of that log, and the chore on top.
    await press(
      ownerPage.getByRole('button', { name: `${OWNER.name} (you), prizes and top chores` }),
    )
    const sheet = ownerPage.getByRole('dialog', { name: OWNER.name })
    await sheet.getByText('1 day in a row').waitFor()
    await sheet
      .getByRole('list', { name: 'Top chores' })
      .getByRole('listitem')
      .filter({ hasText: CHORE })
      .waitFor()
    await press(sheet.getByRole('button', { name: 'Close' }))
  })

  step('the log sheet takes back a log of earlier today', async ({ ownerPage }) => {
    await openTab(ownerPage, 'Chores')
    await waitOutSecondTap(ownerPage)
    await press(ownerPage.getByRole('button', { name: `More for ${CHORE}` }).first())
    const sheet = ownerPage.getByRole('dialog', { name: CHORE })
    await sheet.getByText('You logged it at').waitFor()
    await waitOutSecondTap(ownerPage)
    await press(sheet.getByRole('button', { name: `Undo ${CHORE}` }))
    await sheet.waitFor({ state: 'detached' })
    assert.equal(await shownPoints(ownerPage, OWNER), 0)
  })

  step('a deleted category comes back with its first new chore', async ({ ownerPage }) => {
    await openTab(ownerPage, 'Chores')
    await press(ownerPage.getByRole('button', { name: 'Edit list' }))
    await press(ownerPage.getByRole('button', { name: 'Delete Shopping' }))
    await waitOutSecondTap(ownerPage)
    await press(ownerPage.getByRole('button', { name: 'Delete', exact: true }))
    await ownerPage.getByRole('heading', { name: 'Shopping' }).waitFor({ state: 'detached' })
    await waitOutSecondTap(ownerPage)
    await press(ownerPage.getByRole('button', { name: 'Add a chore to Kitchen' }))
    const sheet = ownerPage.getByRole('dialog', { name: 'Add a chore' })
    await sheet.getByLabel('Name').fill('Buy a gift')
    await sheet.getByLabel('Where is it done?').selectOption('Shopping')
    await sheet.getByLabel('Points', { exact: true }).fill('3')
    await press(sheet.getByRole('button', { name: 'Add chore' }))
    await ownerPage.getByRole('status').filter({ hasText: 'Added Buy a gift.' }).waitFor()
    await ownerPage.getByRole('heading', { name: 'Shopping' }).waitFor()
    await press(ownerPage.getByRole('button', { name: 'Stop editing' }))
  })

  step(
    'the button at the end of the list adds a chore, which comes into view',
    async ({ ownerPage }) => {
      await waitOutSecondTap(ownerPage)
      await press(ownerPage.getByRole('button', { name: 'Add a chore' }))
      const sheet = ownerPage.getByRole('dialog', { name: 'Add a chore' })
      await sheet.getByLabel('Name').fill('Descale the kettle')
      await sheet.getByLabel('Where is it done?').selectOption('Bathroom')
      await sheet.getByLabel('Points', { exact: true }).fill('1')
      await press(sheet.getByRole('button', { name: 'Add chore' }))
      await ownerPage.waitForFunction(() =>
        document.activeElement.textContent.startsWith('Descale the kettle'),
      )
      const check = ownerPage.getByRole('button', { name: 'Log Descale the kettle' })
      assert.ok(await isInReach(check), 'the new chore is out of view')
    },
  )

  step(
    'two quick taps or clicks on "Just log it" log once, and nothing on the page behind it',
    async ({ memberPage }) => {
      let logs = 0
      memberPage.on('request', (request) => {
        if (request.method() === 'POST' && request.url().endsWith('/logs')) {
          logs += 1
        }
      })
      await openTab(memberPage, 'Chores')
      await press(memberPage.getByRole('button', { name: 'Log Make lunch' }).first())
      const sheet = memberPage.getByRole('dialog', { name: 'Make lunch' })
      const box = await sheet.getByRole('button', { name: 'Just log it' }).boundingBox()
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
      await pressAt(memberPage, x, y)
      await sheet.waitFor({ state: 'detached' })
      await pressAt(memberPage, x, y)

      await memberPage.getByRole('status').filter({ hasText: 'Logged Make lunch' }).waitFor()
      assert.equal(logs, 1)
      assert.equal(memberPage.url(), `${APP_URL}/`)
    },
  )

  step(
    'a new household logs a dinner with a tap on its kind, and one that is not on the list',
    async ({ ownerPage, memberPage }) => {
      const pasta = await openKind(memberPage, 'Pasta')
      await toldLogged(memberPage, 'Pasta')
      await pasta.getByText('You logged Pasta at').waitFor()
      await press(pasta.getByRole('button', { name: 'Done' }))

      const wraps = await openKind(memberPage, 'Tacos and wraps')
      await press(wraps.getByRole('button', { name: 'Your own' }))
      await wraps.getByRole('searchbox', { name: 'What was it?' }).fill('Falafel wraps')
      await press(wraps.getByRole('button', { name: 'Add “Falafel wraps” and log it' }))
      await toldLogged(memberPage, 'Falafel wraps')

      // The owner finds it under the same kind.
      await ownerPage.reload()
      const same = await openKind(ownerPage, 'Tacos and wraps')
      await same.getByRole('button', { name: 'Falafel wraps, last today' }).waitFor()
      // The tap on the kind logged it. Undo takes that back.
      await press(same.getByRole('button', { name: 'Undo Make dinner' }))
      await ownerPage.getByRole('dialog', { name: 'Make dinner' }).waitFor()
      await ownerPage.goBack()
      await ownerPage.getByRole('dialog').waitFor({ state: 'detached' })
      assert.equal(ownerPage.url(), `${APP_URL}/`)
    },
  )

  step('a meal logs for yesterday without a name', async ({ memberPage }) => {
    await memberPage.setViewportSize(face.withBars)
    await openTab(memberPage, 'Chores')
    await press(memberPage.getByRole('button', { name: 'Log Make dinner' }).first())
    const sheet = memberPage.getByRole('dialog', { name: 'Make dinner' })
    await press(sheet.getByRole('button', { name: 'Another day, amount or note' }))
    await press(sheet.getByText('Pick a day', { exact: true }))
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    await sheet.getByLabel('Day', { exact: true }).fill(yesterday.toLocaleDateString('sv-SE'))
    assert.ok(
      await isInReach(sheet.getByRole('button', { name: 'Pasta, open' })),
      'no kind in view',
    )
    await press(sheet.getByRole('button', { name: 'Just log it for yesterday' }))
    await memberPage
      .getByRole('status')
      .filter({ hasText: `Logged Make dinner for yesterday, +${DINNER_POINTS}` })
      .waitFor()
    await memberPage.setViewportSize(face.screen)
  })

  ownFlows({ step, newPage, owner: OWNER, member: MEMBER })

  step(
    'two chores ticked in edit mode get points, move and go to the archive together',
    async ({ ownerPage }) => {
      const names = ['Buy a gift', 'Descale the kettle']
      const box = (name) => ownerPage.getByRole('checkbox', { name: `Pick ${name}` })
      const row = (name) => ownerPage.getByRole('listitem').filter({ has: box(name) })
      const bar = ownerPage.getByRole('group', { name: 'Picked chores' })
      const told = (text) => ownerPage.getByRole('status').filter({ hasText: text }).waitFor()

      // On the words of the row, not on the box: the whole row takes the tap. The scroll comes first, as
      // the app ignores a tap on the same spot right after the page moved.
      async function tickBoth() {
        for (const name of names) {
          const words = row(name).locator('label')
          await words.scrollIntoViewIfNeeded()
          await waitOutSecondTap(ownerPage)
          await press(words)
          assert.ok(await box(name).isChecked(), `${name} has no tick`)
        }
        await bar.getByText('2 picked').waitFor()
        await waitOutSecondTap(ownerPage)
      }

      await openTab(ownerPage, 'Chores')
      await press(ownerPage.getByRole('button', { name: 'Edit list' }))
      await tickBoth()
      await press(bar.getByRole('button', { name: 'Points' }))
      const points = ownerPage.getByRole('dialog', { name: 'Points of 2 chores' })
      await points.getByLabel('Points', { exact: true }).fill('5')
      await waitOutSecondTap(ownerPage)
      await press(points.getByRole('button', { name: 'Save' }))
      await told('Set the points of 2 chores to 5 pts.')
      for (const name of names) {
        await row(name).getByText('5 pts', { exact: true }).waitFor()
      }

      await tickBoth()
      await press(bar.getByRole('button', { name: 'Move' }))
      const move = ownerPage.getByRole('dialog', { name: 'Move 2 chores' })
      await move.getByLabel('Where are they done?').selectOption('Laundry')
      await waitOutSecondTap(ownerPage)
      await press(move.getByRole('button', { name: 'Move', exact: true }))
      await told('Moved 2 chores. They are under Laundry now.')
      await waitOutSecondTap(ownerPage)
      await press(placePick(ownerPage, 'Laundry'))
      for (const name of names) {
        await row(name).waitFor()
      }

      await tickBoth()
      await press(bar.getByRole('button', { name: 'Archive' }))
      await told('Archived 2 chores.')
      for (const name of names) {
        await ownerPage.getByRole('button', { name: `Bring back ${name}` }).waitFor()
      }
      await waitOutSecondTap(ownerPage)
      await press(placePick(ownerPage, face.allPlaces))
      await press(ownerPage.getByRole('button', { name: 'Stop editing' }))
      await logButton(ownerPage).waitFor()
      for (const name of names) {
        assert.equal(await ownerPage.getByText(name, { exact: true }).count(), 0)
      }
    },
  )

  step('a wrong log is removed on History, and can be logged again', async ({ memberPage }) => {
    await openTab(memberPage, 'History')
    await press(memberPage.getByRole('button', { name: 'Edit list' }))
    await press(memberPage.getByRole('button', { name: /^Change Make dinner: Falafel wraps by/ }))

    await waitOutSecondTap(memberPage)
    await press(memberPage.getByRole('button', { name: 'Remove', exact: true }))
    await memberPage.getByText('Remove your "Make dinner: Falafel wraps"').waitFor()
    await waitOutSecondTap(memberPage)
    await press(memberPage.getByRole('button', { name: 'Remove', exact: true }))
    await memberPage
      .getByRole('status')
      .filter({ hasText: 'Removed Make dinner: Falafel wraps' })
      .waitFor()

    // Its place offers to log it again, in the sheet with the dish on the button.
    await waitOutSecondTap(memberPage)
    await press(memberPage.getByRole('button', { name: 'Log it again' }))
    await memberPage.getByRole('button', { name: /^Log Falafel wraps/ }).waitFor()
    await waitOutSecondTap(memberPage)
    await press(memberPage.getByRole('button', { name: 'Close' }))
  })

  step(
    'the open tab, the picked person and the picked chores show in high contrast',
    async ({ memberPage }) => {
      await memberPage.emulateMedia({ forcedColors: 'active' })
      const icon = memberPage
        .getByRole('link', { name: 'History', exact: true })
        .locator('.tab-icon')
      const you = memberPage.locator('.chart-row').filter({ hasText: '(you)' })
      const openIcon = await icon.screenshot()
      const notPicked = await you.screenshot()

      await press(you.getByRole('button'))
      await memberPage.getByRole('button', { name: 'Show everyone' }).waitFor()
      assert.ok(!notPicked.equals(await you.screenshot()), 'a pick looks like no pick')
      await openTab(memberPage, 'Chores')
      assert.ok(!openIcon.equals(await icon.screenshot()), 'the open tab looks like the others')
      const all = placePick(memberPage, face.allPlaces)
      const pickedChoice = await all.screenshot()
      await press(placePick(memberPage, 'Not done in a while'))
      assert.ok(!pickedChoice.equals(await all.screenshot()), 'picked chores look like no pick')
      await memberPage.emulateMedia({ forcedColors: 'none' })
    },
  )

  step('the headings of History and People start at the same height', async ({ memberPage }) => {
    const headingTop = async (tab) => {
      await openTab(memberPage, tab)
      const heading = memberPage.getByRole('heading', { level: 1, name: tab })
      return (await heading.boundingBox()).y
    }
    assert.equal(await headingTop('History'), await headingTop('People'))
  })

  step('the owner makes the member an admin and back, under their name', async ({ ownerPage }) => {
    await openPeople(ownerPage)
    const person = ownerPage
      .getByRole('list', { name: 'At home' })
      .getByRole('listitem')
      .filter({ hasText: MEMBER.name })
    for (const [action, role] of [
      ['Make admin', 'Admin'],
      ['Make member', 'Member'],
    ]) {
      await press(person.getByRole('button', { name: `Manage ${MEMBER.name}` }))
      await press(person.getByRole('button', { name: action }))
      // The same words on the question, on about the same spot.
      await waitOutSecondTap(ownerPage)
      await press(person.getByRole('button', { name: action }))
      await person.getByText(role, { exact: true }).waitFor()
      await waitOutSecondTap(ownerPage)
    }
  })

  step(
    'Log out takes the login off this browser, and the person logs in again',
    async ({ memberPage }) => {
      const context = memberPage.context()
      const loginCookie = async () =>
        (await context.cookies(APP_URL + '/api')).find(({ name }) => name === 'chorelog_login')
      assert.notEqual(await loginCookie(), undefined)
      await openPeople(memberPage)
      await press(memberPage.getByRole('button', { name: 'Log out', exact: true }))
      await memberPage.waitForURL(isAt('/login'))
      assert.equal(await loginCookie(), undefined)

      // "Log in" can come where "Log out" was.
      await waitOutSecondTap(memberPage)
      await sendLogIn(memberPage, MEMBER)
      await memberPage.waitForURL(isAt('/'))
    },
  )

  step(
    'both delete their accounts, and the owner can no longer log in',
    async ({ ownerPage, memberPage }) => {
      // The owner is the last to go, so the household is deleted with them.
      await deleteAccount(memberPage, `you leave ${HOUSEHOLD_NAME}`)
      await deleteAccount(ownerPage, `${HOUSEHOLD_NAME} is deleted for good`)

      await sendLogIn(ownerPage, OWNER)
      await ownerPage.getByRole('alert').filter({ hasText: 'Wrong email or password.' }).waitFor()
    },
  )

  step('a visitor tries the app without an account', async () => {
    const page = await newPage()
    pages.visitorPage = page
    await page.goto('./')
    await press(page.getByRole('button', { name: 'Try the app' }))
    const note = page.getByRole('complementary', { name: 'Trial' })
    await note.getByText(/Trial with invented people\s*Ends tomorrow at/).waitFor()

    await press(logButton(page))
    await page
      .getByRole('status')
      .filter({ hasText: `Logged ${CHORE}, +${CHORE_POINTS}` })
      .waitFor()
    await openPeople(page)
    await page.getByRole('listitem').filter({ hasText: 'Elias' }).waitFor()
    await page.getByText("In a trial you can't invite anyone.").waitFor()

    // Back stays in the trial: the first page is only for someone with no login.
    await page.goto('./register')
    await page.waitForURL(isAt('/'))
  })

  step(
    'in a home with floors, a picked room shows only its chores, and one press logs only that room',
    async ({ visitorPage }) => {
      await press(placeWord(visitorPage, face, 'Upstairs'))
      await visitorPage
        .getByRole('heading', { name: 'Kitchen', exact: true })
        .waitFor({ state: 'detached' })
      await press(placePick(visitorPage, 'Upstairs balcony'))
      await press(placePick(visitorPage, 'Upstairs bathroom'))
      await visitorPage
        .getByRole('button', { name: 'Log Make the bed' })
        .waitFor({ state: 'detached' })
      await press(visitorPage.getByRole('button', { name: /^Log Vacuum/ }))
      await visitorPage
        .getByRole('status')
        .filter({ hasText: 'Logged Vacuum: Upstairs bathroom, +1' })
        .waitFor()
      await press(visitorPage.getByRole('button', { name: /^Undo Vacuum/ }))
      await visitorPage.getByRole('status').filter({ hasText: 'Removed Vacuum' }).waitFor()

      await press(placeWord(visitorPage, face, face.allRooms))
      await logButton(visitorPage).waitFor()
    },
  )

  step(
    'a visitor keeps the household of the trial with an account',
    async ({ visitorPage: page }) => {
      const note = page.getByRole('complementary', { name: 'Trial' })
      await press(note.getByRole('link', { name: 'Make an account' }))
      await press(page.getByRole('button', { name: 'Keep The Treehouse' }))
      await page.getByLabel('Your name').fill(VISITOR.name)
      // On a phone the tab bar would stand over the button.
      const menus = await page.getByRole('navigation', { name: 'Main' }).count()
      assert.equal(menus, face.name === 'phone' ? 0 : 1)
      await page.getByLabel('Email').fill(VISITOR.email)
      await page.getByLabel(/^Password/).fill(PASSWORD)
      await waitOutSecondTap(page)
      await press(page.getByRole('button', { name: 'Make an account' }))
      await page.getByRole('status').filter({ hasText: 'The Treehouse is yours now.' }).waitFor()
      await skipRooms(page, 'Keep the rooms of the trial')
      await page.waitForURL(isAt('/'))
      assert.equal(await note.count(), 0)

      // Alone in it, with the one log of before.
      assert.equal(await shownPoints(page, VISITOR), CHORE_POINTS)
      await openPeople(page)
      await page.getByRole('button', { name: 'Invite someone' }).waitFor()
      assert.equal(await page.getByRole('listitem').filter({ hasText: 'Elias' }).count(), 0)
      await deleteAccount(page, 'The Treehouse is deleted for good')
    },
  )

  step('the security policy of the API blocked nothing of the app', () => {
    assert.deepEqual(blockedByPolicy, [])
  })
}
