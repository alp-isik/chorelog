// In Chrome on a phone screen: register, start a household with a pet, replace its invite link, open it as a
// visitor and join with the new code. Log a chore, Undo, see the streak, and take back a log of earlier
// in the log sheet. Add a category with a chore, and a chore at the end of the list. Double tap in a
// sheet, log a dinner in two taps, one that is not on the list, and one for yesterday. Remove a wrong
// log on Stats, look at high contrast, compare two headings, look for 3 chores on the first
// screen, pick a category far in the row, make the member an admin and back, log out and in, and
// delete both accounts. At the end, a visitor opens a trial, logs in it and ends it, and opens an old
// link for a new password and the privacy page.
//
// Run it after npm run build, with the API started after that build (npm start in backend/):
// npm run test:flows
// It opens the app from the API, as on the live site, so the security headers count too. For
// another address than http://localhost:3000, set APP_URL.
// Each run makes 2 new accounts (flow-owner-<time> and flow-member-<time>) and deletes them at the end.
// The app archives a deleted account, so each run leaves 2 archived accounts, and no household.
// It also leaves a trial, which the API deletes a day later.
// The API allows 10 new accounts per address in 15 minutes, so run it at most 5 times in that time.
// And 10 trials in a day: start the API again after 10 runs.

import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright-core'
import {
  cookieOf,
  leaveInvitePage,
  phoneContext,
  register,
  sendLogIn,
  startHousehold,
  waitOutSecondTap,
} from './app-steps.js'

const baseURL = process.env.APP_URL ?? 'http://localhost:3000'
const RUN = Date.now()
const PASSWORD = 'flow-check-1234'
const OWNER = {
  name: `Owner ${RUN % 100000}`,
  email: `flow-owner-${RUN}@test.com`,
  password: PASSWORD,
}
const MEMBER = {
  name: `Member ${RUN % 100000}`,
  email: `flow-member-${RUN}@test.com`,
  password: PASSWORD,
}
const HOUSEHOLD_NAME = `Flow check ${RUN % 100000}`
// A starter chore: 2 points at medium priority (x2), so one log is worth 4 points
// (backend/data/choreLists.js).
const CHORE = 'Tidy the kitchen'
const CHORE_POINTS = 4
// Make dinner: 3 points at medium priority.
const DINNER_POINTS = 6
// 8 capital letters and digits (CODE_LENGTH and CODE_LETTERS in backend/utils/inviteCode.js).
const INVITE_CODE = /^[A-Z0-9]{8}$/

// The tests run in order and share these: each one goes on from where the one before stopped.
let browser
let ownerPage
let memberPage
let inviteCode
// What the security policy of the API (backend/app.js) blocked, in the words of Chrome.
const blockedByPolicy = []

async function newPhonePage() {
  const context = await browser.newContext(phoneContext(baseURL))
  const page = await context.newPage()
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) {
      blockedByPolicy.push(message.text())
    }
  })
  return page
}

function isAt(path) {
  return (url) => url.pathname === path
}

// Goes to a page with the tab bar, like a person does.
async function openTab(page, name) {
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name, exact: true })
    .click()
}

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
async function shownPoints(page, person) {
  await openTab(page, 'Points')
  const text = await pointsRow(page, person).textContent()
  return Number(text.match(/(\d+) pts/)[1])
}

// Both chore lists ("Your usual" and the category) can show the chore: either button logs it.
function logButton(page) {
  return page.getByRole('button', { name: `Log ${CHORE}` }).first()
}

// warning: a part of what the person reads before the press.
async function deleteAccount(page, warning) {
  await openTab(page, 'People')
  await page.getByRole('link', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Delete account' }).click()
  await page.getByText(warning).waitFor()
  await page.getByLabel('Current password').fill(PASSWORD)
  await waitOutSecondTap(page)
  await page.getByRole('button', { name: 'Delete my account' }).click()
  await page.waitForURL(isAt('/login'))
}

// A run that fails halfway leaves its accounts. This deletes them through the API. A 401 at login
// means the account is gone already.
async function deleteLeftAccount(person) {
  const login = await fetch(baseURL + '/api/auth/login', {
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
  const deleted = await fetch(baseURL + '/api/auth/me', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: cookieOf(login) },
    body: JSON.stringify({ currentPassword: PASSWORD, deletesHousehold: true }),
  })
  if (!deleted.ok) {
    console.warn(`Could not delete ${person.email}: ${deleted.status}`)
  }
}

// The tests go on from each other. After a failed one, the rest are skipped, so they do not each
// wait out a timeout and hide the first error.
let failedTest = null

function step(name, run) {
  test(name, async (t) => {
    if (failedTest !== null) {
      t.skip(`"${failedTest}" failed`)
      return
    }
    try {
      await run()
    } catch (error) {
      failedTest = name
      throw error
    }
  })
}

before(async () => {
  const answer = await fetch(baseURL).catch(() => null)
  if (answer === null || !answer.ok) {
    throw new Error(
      `No app at ${baseURL}. Run npm run build, then start the API: npm start in backend/.`,
    )
  }
  browser = await chromium.launch({ channel: 'chrome' })
  ownerPage = await newPhonePage()
  memberPage = await newPhonePage()
})

after(async () => {
  try {
    if (browser) {
      // The member goes first: an owner with others in the household cannot delete the account.
      await deleteLeftAccount(MEMBER)
      await deleteLeftAccount(OWNER)
    }
  } finally {
    await browser?.close()
  }
})

step('an owner registers, starts a household and gets an invite code', async () => {
  await register(ownerPage, OWNER)
  await ownerPage.getByLabel('We have a pet').check()
  await startHousehold(ownerPage, HOUSEHOLD_NAME)
  inviteCode = await ownerPage.getByText(INVITE_CODE).textContent()

  await leaveInvitePage(ownerPage)
  await ownerPage.waitForURL(isAt('/'))
  await logButton(ownerPage).waitFor()
  await ownerPage.getByRole('button', { name: 'Log Walk the dog' }).waitFor()
})

step('a new invite link replaces the old one and still waits for Join', async () => {
  // A stand-in for the phone's share menu keeps what "Share invite" sends. The sheet asks for it
  // when it opens.
  await ownerPage.evaluate(() => {
    navigator.share = async (data) => {
      window.sharedInvite = data
    }
  })
  await openPeople(ownerPage)
  await ownerPage.getByRole('button', { name: 'Invite someone' }).click()
  const oldCode = inviteCode
  const oldLink = `${baseURL}/start?code=${oldCode}`
  await ownerPage.getByText(oldCode, { exact: true }).waitFor()

  const renew = ownerPage.getByRole('button', { name: 'Make a new code' })
  await renew.click()
  // The same words on the question, on about the same spot.
  await waitOutSecondTap(ownerPage)
  await renew.click()
  await ownerPage.getByText(oldCode, { exact: true }).waitFor({ state: 'detached' })
  inviteCode = await ownerPage.getByText(INVITE_CODE).textContent()
  assert.notEqual(inviteCode, oldCode)
  await waitOutSecondTap(ownerPage)
  const newLink = `${baseURL}/start?code=${inviteCode}`

  await ownerPage.getByRole('button', { name: 'Share invite' }).click()
  const shared = await ownerPage.waitForFunction(() => window.sharedInvite)
  assert.equal((await shared.jsonValue()).url, newLink)
  await ownerPage.getByRole('button', { name: 'Close' }).click()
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
  await memberPage.getByRole('button', { name: 'Join household' }).click()
  await memberPage
    .getByRole('alert')
    .filter({ hasText: 'No household has this invite code.' })
    .waitFor()

  let joins = 0
  memberPage.on('request', (request) => {
    if (request.url().endsWith('/api/group/join')) {
      joins += 1
    }
  })
  await memberPage.goto(newLink)
  assert.equal(await field.inputValue(), inviteCode)
  assert.equal(joins, 0)
})

step('a second person joins the household with the invite code', async () => {
  // A person can also enter the code by hand.
  await memberPage.getByLabel('Invite code').clear()
  await memberPage.getByLabel('Invite code').fill(inviteCode)
  await memberPage.getByRole('button', { name: 'Join household' }).click()
  await memberPage.waitForURL(isAt('/'))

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

step('a log adds its points, and Undo takes them back', async () => {
  await logButton(ownerPage).click()
  await ownerPage
    .getByRole('status')
    .filter({ hasText: `Logged ${CHORE}, +${CHORE_POINTS}` })
    .waitFor()
  assert.equal(await shownPoints(ownerPage, OWNER), CHORE_POINTS)

  await openTab(ownerPage, 'Chores')
  await logButton(ownerPage).click()
  await ownerPage.getByRole('button', { name: `Undo ${CHORE}` }).click()
  await ownerPage
    .getByRole('status')
    .filter({ hasText: `Removed ${CHORE}` })
    .waitFor()
  assert.equal(await shownPoints(ownerPage, OWNER), CHORE_POINTS)

  // Their sheet has the streak of that log, and the chore on top.
  await ownerPage
    .getByRole('button', { name: `${OWNER.name} (you), prizes and top chores` })
    .click()
  const sheet = ownerPage.getByRole('dialog', { name: OWNER.name })
  await sheet.getByText('1 day in a row').waitFor()
  await sheet
    .getByRole('list', { name: 'Top chores' })
    .getByRole('listitem')
    .filter({ hasText: CHORE })
    .waitFor()
  await sheet.getByRole('button', { name: 'Close' }).click()
})

step('the log sheet takes back a log of earlier today', async () => {
  await openTab(ownerPage, 'Chores')
  await waitOutSecondTap(ownerPage)
  await ownerPage
    .getByRole('button', { name: `More for ${CHORE}` })
    .first()
    .click()
  const sheet = ownerPage.getByRole('dialog', { name: CHORE })
  await sheet.getByText('You logged it at').waitFor()
  await waitOutSecondTap(ownerPage)
  await sheet.getByRole('button', { name: `Undo ${CHORE}` }).click()
  await sheet.waitFor({ state: 'detached' })
  assert.equal(await shownPoints(ownerPage, OWNER), 0)
})

// True when a finger can tap the middle of the part: it is on the screen, and nothing is over it.
function isInReach(part) {
  return part.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return element.contains(document.elementFromPoint(x + width / 2, y + height / 2))
  })
}

step('a new category comes into view, and gets a chore', async () => {
  await openTab(ownerPage, 'Chores')
  await ownerPage.getByRole('button', { name: 'Edit list' }).click()
  // In the middle of the list by its name, and the form is at the end.
  await ownerPage.getByLabel('New category').fill('Garden')
  await ownerPage.getByRole('button', { name: 'Add', exact: true }).click()
  const add = ownerPage.getByRole('button', { name: 'Add a chore to Garden' })
  await ownerPage.waitForFunction(() => document.activeElement.textContent === 'Garden')
  assert.ok(await isInReach(add), 'the new category is out of view')

  await add.click()
  const sheet = ownerPage.getByRole('dialog', { name: 'Add a chore' })
  await sheet.getByLabel('Name').fill('Mow the lawn')
  await sheet.getByLabel('Points', { exact: true }).fill('3')
  await sheet.getByRole('button', { name: 'Add chore' }).click()
  await ownerPage.getByRole('status').filter({ hasText: 'Added Mow the lawn.' }).waitFor()
  await ownerPage.getByRole('button', { name: 'Stop editing' }).click()
})

step('the button at the end of the list adds a chore, which comes into view', async () => {
  await waitOutSecondTap(ownerPage)
  await ownerPage.getByRole('button', { name: 'Add a chore' }).click()
  const sheet = ownerPage.getByRole('dialog', { name: 'Add a chore' })
  await sheet.getByLabel('Name').fill('Descale the kettle')
  await sheet.getByLabel('Category').selectOption('Bathroom')
  await sheet.getByLabel('Points', { exact: true }).fill('1')
  await sheet.getByRole('button', { name: 'Add chore' }).click()
  await ownerPage.waitForFunction(() =>
    document.activeElement.textContent.startsWith('Descale the kettle'),
  )
  const check = ownerPage.getByRole('button', { name: 'Log Descale the kettle' })
  assert.ok(await isInReach(check), 'the new chore is out of view')
})

step('a double tap on "Just log it" logs once, and nothing on the page behind it', async () => {
  let logs = 0
  memberPage.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/complete')) {
      logs += 1
    }
  })
  await openTab(memberPage, 'Chores')
  await memberPage.getByRole('button', { name: 'Log Make lunch' }).first().click()
  const sheet = memberPage.getByRole('dialog', { name: 'Make lunch' })
  const box = await sheet.getByRole('button', { name: 'Just log it' }).boundingBox()
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await memberPage.mouse.click(x, y)
  await sheet.waitFor({ state: 'detached' })
  await memberPage.mouse.click(x, y)

  await memberPage.getByRole('status').filter({ hasText: 'Logged Make lunch' }).waitFor()
  assert.equal(logs, 1)
  assert.equal(new URL(memberPage.url()).pathname, '/')
})

// The log sheet of "Make dinner", with one of its kinds open.
async function openKind(page, kind) {
  await openTab(page, 'Chores')
  await page.getByRole('button', { name: 'Log Make dinner' }).first().click()
  await waitOutSecondTap(page)
  await page.getByRole('button', { name: `${kind}, open` }).click()
  await waitOutSecondTap(page)
  return page.getByRole('dialog', { name: kind })
}

function toldLogged(page, name) {
  return page
    .getByRole('status')
    .filter({ hasText: `Logged Make dinner: ${name}, +${DINNER_POINTS}` })
    .waitFor()
}

step('a new household logs a dinner in two taps, and one that is not on the list', async () => {
  const pasta = await openKind(memberPage, 'Pasta')
  await pasta.getByRole('button', { name: `Just pasta, +${DINNER_POINTS}` }).click()
  await toldLogged(memberPage, 'Pasta')

  const wraps = await openKind(memberPage, 'Tacos and wraps')
  await wraps.getByRole('button', { name: 'Your own' }).click()
  await wraps.getByRole('searchbox', { name: 'What was it?' }).fill('Falafel wraps')
  await wraps.getByRole('button', { name: 'Add “Falafel wraps” and log it' }).click()
  await toldLogged(memberPage, 'Falafel wraps')

  // The owner finds it under the same kind. Back goes to the kinds, then out of the sheet.
  await ownerPage.reload()
  const same = await openKind(ownerPage, 'Tacos and wraps')
  await same.getByRole('button', { name: 'Falafel wraps, last today' }).waitFor()
  await ownerPage.goBack()
  await ownerPage.getByRole('dialog', { name: 'Make dinner' }).waitFor()
  await ownerPage.goBack()
  await ownerPage.getByRole('dialog').waitFor({ state: 'detached' })
  assert.equal(new URL(ownerPage.url()).pathname, '/')
})

step('a meal logs for yesterday without a name', async () => {
  // As high as a phone with the bars of the browser.
  await memberPage.setViewportSize({ width: 390, height: 660 })
  await openTab(memberPage, 'Chores')
  await memberPage.getByRole('button', { name: 'Log Make dinner' }).first().click()
  const sheet = memberPage.getByRole('dialog', { name: 'Make dinner' })
  await sheet.getByRole('button', { name: 'How many, when, note' }).click()
  await sheet.getByText('Pick a day', { exact: true }).click()
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  await sheet.getByLabel('Day', { exact: true }).fill(yesterday.toLocaleDateString('sv-SE'))
  assert.ok(await isInReach(sheet.getByRole('button', { name: 'Pasta, open' })), 'no kind in view')
  await sheet.getByRole('button', { name: 'Just log it for yesterday' }).click()
  await memberPage
    .getByRole('status')
    .filter({ hasText: `Logged Make dinner for yesterday, +${DINNER_POINTS}` })
    .waitFor()
  await memberPage.setViewportSize({ width: 390, height: 844 })
})

// How far the part is from the tab bar at the bottom. Under 0, the bar covers it.
function roomOverTabs(page, part) {
  return part.evaluate((element) => {
    const bar = document.querySelector('nav').getBoundingClientRect()
    return bar.top - element.getBoundingClientRect().bottom
  })
}

step('a wrong log is removed on Stats, and the question opens over the tab bar', async () => {
  // A low screen, with the trash can at a few heights over the bar.
  await memberPage.setViewportSize({ width: 320, height: 520 })
  await openTab(memberPage, 'Stats')
  await memberPage.getByRole('button', { name: 'Edit list' }).click()
  const trash = memberPage.getByRole('button', { name: /^Remove Make dinner: Falafel wraps by/ })
  const cancel = memberPage.getByRole('button', { name: 'Cancel' })
  await trash.waitFor()
  for (const height of [120, 80, 40, 4]) {
    if (await cancel.isVisible()) {
      await cancel.click()
      await waitOutSecondTap(memberPage)
    }
    const move = height - (await roomOverTabs(memberPage, trash))
    await memberPage.evaluate((distance) => window.scrollBy(0, distance), move)
    await trash.click()
    await cancel.waitFor()
    const room = await roomOverTabs(memberPage, cancel)
    assert.ok(room >= 0, `the tab bar covers the buttons, ${height} px over it`)
  }

  await waitOutSecondTap(memberPage)
  await memberPage.getByRole('button', { name: 'Remove', exact: true }).click()
  await memberPage
    .getByRole('status')
    .filter({ hasText: 'Removed Make dinner: Falafel wraps' })
    .waitFor()

  // Its place offers to log it again, in the sheet with the dish on the button.
  await waitOutSecondTap(memberPage)
  await memberPage.getByRole('button', { name: 'Log it again' }).click()
  await memberPage.getByRole('button', { name: /^Log Falafel wraps/ }).waitFor()
  await waitOutSecondTap(memberPage)
  await memberPage.getByRole('button', { name: 'Close' }).click()
  await memberPage.setViewportSize({ width: 390, height: 844 })
})

step('the open tab, the picked person and the picked chores show in high contrast', async () => {
  await memberPage.emulateMedia({ forcedColors: 'active' })
  const icon = memberPage.getByRole('link', { name: 'Stats', exact: true }).locator('.tab-icon')
  const everyone = memberPage.locator('.person-choice').filter({ hasText: 'Everyone' })
  const openIcon = await icon.screenshot()
  const pickedPerson = await everyone.screenshot()

  await memberPage.locator('.person-choice').filter({ hasText: 'You' }).click()
  assert.ok(!pickedPerson.equals(await everyone.screenshot()), 'a pick looks like no pick')
  await openTab(memberPage, 'Chores')
  assert.ok(!openIcon.equals(await icon.screenshot()), 'the open tab looks like the others')
  const all = memberPage.locator('.choice').filter({ hasText: /^All$/ })
  const pickedChoice = await all.screenshot()
  await memberPage.locator('.choice').filter({ hasText: 'Not done in a while' }).click()
  assert.ok(!pickedChoice.equals(await all.screenshot()), 'picked chores look like no pick')
  await memberPage.emulateMedia({ forcedColors: 'none' })
})

step('the headings of Stats and People start at the same height', async () => {
  const headingTop = async (tab) => {
    await openTab(memberPage, tab)
    const heading = memberPage.getByRole('heading', { level: 1, name: tab })
    return (await heading.boundingBox()).y
  }
  assert.equal(await headingTop('Stats'), await headingTop('People'))
})

// 3, not 4: the choices and the bar over the full note have a line of their own (docs/decisions.md).
step('3 chores show on Chores without a scroll, also with the bars of the browser', async () => {
  await ownerPage.setViewportSize({ width: 390, height: 664 })
  await openTab(ownerPage, 'Points')
  await openTab(ownerPage, 'Chores')
  const row = ownerPage.getByRole('listitem').filter({ hasText: CHORE }).first()
  const { height } = await row.boundingBox()
  const first = await ownerPage.locator('main li').first().boundingBox()
  const bar = await ownerPage.getByRole('navigation', { name: 'Main' }).boundingBox()
  // The tab bar may cover the empty edge of the last row.
  const covered = first.y + 3 * height - bar.y
  assert.ok(covered <= 8, `the tab bar covers ${covered} px of the 3rd chore`)
  await ownerPage.setViewportSize({ width: 390, height: 844 })
})

// True when the row of choices shows the whole choice.
async function showsWhole(page, choice) {
  const { x, width } = await choice.boundingBox()
  return x >= 0 && x + width <= page.viewportSize().width
}

step('a category far in the row is one tap, and comes into view after Back', async () => {
  const last = ownerPage.locator('.choice').filter({ hasText: /^Other$/ })
  assert.ok(!(await showsWhole(ownerPage, last)), 'the row has nothing to swipe to')
  await last.click()
  const chore = ownerPage.getByRole('link', { name: /^Fix something/ })
  await chore.waitFor()
  assert.equal(await ownerPage.getByRole('button', { name: `Log ${CHORE}` }).count(), 0)

  await waitOutSecondTap(ownerPage)
  await chore.click()
  await ownerPage.getByRole('heading', { level: 1, name: 'Fix something' }).waitFor()
  await ownerPage.goBack()
  await last.waitFor()
  assert.ok(await showsWhole(ownerPage, last), 'the picked category is out of view')
  assert.ok(await last.getByRole('radio').isChecked())
})

step('the owner makes the member an admin and back, under their name', async () => {
  await openPeople(ownerPage)
  const person = ownerPage
    .getByRole('list', { name: 'At home' })
    .getByRole('listitem')
    .filter({ hasText: MEMBER.name })
  for (const [action, role] of [
    ['Make admin', 'Admin'],
    ['Make member', 'Member'],
  ]) {
    await person.getByRole('button', { name: `Manage ${MEMBER.name}` }).click()
    await person.getByRole('button', { name: action }).click()
    // The same words on the question, on about the same spot.
    await waitOutSecondTap(ownerPage)
    await person.getByRole('button', { name: action }).click()
    await person.getByText(role, { exact: true }).waitFor()
    await waitOutSecondTap(ownerPage)
  }
})

step('no script can read the login, and Log out ends it at the API too', async () => {
  const context = memberPage.context()
  const loginCookie = async () =>
    (await context.cookies(baseURL + '/api')).find(({ name }) => name === 'chorelog_login')
  const { value: token, httpOnly, sameSite } = await loginCookie()
  assert.deepEqual({ httpOnly, sameSite }, { httpOnly: true, sameSite: 'Strict' })
  const readable = await memberPage.evaluate(() => document.cookie + JSON.stringify(localStorage))
  assert.ok(!readable.includes(token), 'a script on the page can read the login')

  await openPeople(memberPage)
  await memberPage.getByRole('link', { name: 'Settings' }).click()
  await memberPage.getByRole('button', { name: 'Log out', exact: true }).click()
  await memberPage.waitForURL(isAt('/login'))
  assert.equal(await loginCookie(), undefined)

  await sendLogIn(memberPage, MEMBER)
  await memberPage.waitForURL(isAt('/'))
})

step('both delete their accounts, and the owner can no longer log in', async () => {
  // The owner is the last to go, so the household is deleted with them.
  await deleteAccount(memberPage, `you leave ${HOUSEHOLD_NAME}`)
  await deleteAccount(ownerPage, `${HOUSEHOLD_NAME} is deleted for good`)

  await sendLogIn(ownerPage, OWNER)
  await ownerPage.getByRole('alert').filter({ hasText: 'Wrong email or password.' }).waitFor()
})

step('a visitor tries it without an account, and ends the trial', async () => {
  const page = await newPhonePage()
  await page.goto('/')
  await page.getByRole('button', { name: 'Try it without an account' }).click()
  const note = page.getByRole('complementary', { name: 'Trial' })
  await note.getByText(/The people are invented, and all of it is deleted tomorrow at/).waitFor()

  await logButton(page).click()
  await page
    .getByRole('status')
    .filter({ hasText: `Logged ${CHORE}, +${CHORE_POINTS}` })
    .waitFor()
  await openPeople(page)
  await page.getByRole('listitem').filter({ hasText: 'Elias' }).waitFor()
  await page.getByText("In a trial you can't invite anyone.").waitFor()

  // Back stays in the trial: the first page is only for someone with no login.
  await page.goto('/register')
  await page.waitForURL(isAt('/'))

  await note.getByRole('button', { name: 'Make an account' }).click()
  await waitOutSecondTap(page)
  await note.getByRole('button', { name: 'End the trial' }).click()
  await page.waitForURL(isAt('/register'))
  await page.getByRole('heading', { name: 'Make an account' }).waitFor()
})

step(
  'an old link for a new password gives the way to a new one, and the privacy page opens',
  async () => {
    const page = await newPhonePage()
    await page.goto('/new-password#an-old-token')
    await page.getByRole('heading', { name: 'This link does not work any more' }).waitFor()
    await page.getByRole('link', { name: 'Send me a new link' }).click()
    await page.getByRole('heading', { name: 'Forgot your password?' }).waitFor()

    await page.goto('/register')
    const [privacy] = await Promise.all([
      page.context().waitForEvent('page'),
      page.getByRole('link', { name: 'What ChoreLog stores about you' }).click(),
    ])
    await privacy.getByRole('heading', { name: 'For how long' }).waitFor()
  },
)

step('the security policy of the API blocked nothing of the app', () => {
  assert.deepEqual(blockedByPolicy, [])
})
