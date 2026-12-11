// The main flows of the app in a real Chrome, on a phone screen: register, start a household, join it
// with the invite code, log a chore, Undo, and delete both accounts. Node's test runner runs it.
//
// Run it with the API on (npm start in backend/) after npm run build: npm run test:flows
// Each run makes 2 new accounts (flow-owner-<time> and flow-member-<time>) and deletes them at the end.
// The API allows 10 new accounts per address in 15 minutes, so run it at most 5 times in that time.

import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright-core'
import { phoneContext, register, sendLogIn, startHousehold, startPreview } from './app-steps.js'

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
// 8 capital letters and digits (CODE_LENGTH and CODE_LETTERS in backend/services/group.js).
const INVITE_CODE = /^[A-Z0-9]{8}$/

// The tests run in order and share these: each one goes on from where the one before stopped.
let server
let baseURL
let browser
let ownerPage
let memberPage
let inviteCode

async function newPhonePage() {
  const context = await browser.newContext(phoneContext(baseURL))
  return context.newPage()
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

// The points of a member this week, as the Household page shows them.
async function weekPoints(page, person) {
  await openTab(page, 'Household')
  const text = await pointsRow(page, person).textContent()
  return Number(text.match(/(\d+) pts/)[1])
}

// Both chore lists ("Your usual" and the category) can show the chore: either button logs it.
function logButton(page) {
  return page.getByRole('button', { name: `Log ${CHORE}` }).first()
}

async function deleteAccount(page) {
  await openTab(page, 'Profile')
  await page.getByRole('button', { name: 'Delete account' }).click()
  await page.getByLabel('Current password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Delete my account' }).click()
  await page.waitForURL(isAt('/login'))
}

// A run that fails halfway leaves its accounts. This deletes them through the API.
async function deleteLeftAccount(person) {
  const login = await fetch(baseURL + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: person.email, password: PASSWORD }),
  })
  if (!login.ok) {
    return
  }
  const { token } = await login.json()
  await fetch(baseURL + '/api/auth/me', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ currentPassword: PASSWORD }),
  })
}

before(async () => {
  const started = await startPreview(4174)
  server = started.server
  baseURL = started.baseURL
  browser = await chromium.launch({ channel: 'chrome' })
  ownerPage = await newPhonePage()
  memberPage = await newPhonePage()
})

after(async () => {
  if (server) {
    // The member goes first: an owner with others in the household cannot delete the account.
    await deleteLeftAccount(MEMBER)
    await deleteLeftAccount(OWNER)
  }
  await browser?.close()
  await server?.close()
})

test('an owner registers, starts a household and gets an invite code', async () => {
  await register(ownerPage, OWNER)
  await startHousehold(ownerPage, HOUSEHOLD_NAME)
  inviteCode = await ownerPage.getByText(INVITE_CODE).textContent()

  await ownerPage.getByRole('button', { name: 'Go to my household' }).click()
  await ownerPage.waitForURL(isAt('/'))
  await logButton(ownerPage).waitFor()
})

test('a second person joins the household with the invite code', async () => {
  await register(memberPage, MEMBER)
  await memberPage.getByLabel('Invite code').fill(inviteCode)
  await memberPage.getByRole('button', { name: 'Join household' }).click()
  await memberPage.waitForURL(isAt('/'))

  await openTab(memberPage, 'Household')
  await pointsRow(memberPage, OWNER).waitFor()
  await pointsRow(memberPage, MEMBER).waitFor()
})

test('a log adds its points, and Undo takes them back', async () => {
  await logButton(ownerPage).click()
  await ownerPage
    .getByRole('status')
    .filter({ hasText: `Logged ${CHORE}, +${CHORE_POINTS}` })
    .waitFor()
  assert.equal(await weekPoints(ownerPage, OWNER), CHORE_POINTS)

  await openTab(ownerPage, 'Chores')
  await logButton(ownerPage).click()
  await ownerPage.getByRole('button', { name: 'Undo' }).click()
  await ownerPage
    .getByRole('status')
    .filter({ hasText: `Undid ${CHORE}.` })
    .waitFor()
  assert.equal(await weekPoints(ownerPage, OWNER), CHORE_POINTS)
})

test('both delete their accounts, and the owner can no longer log in', async () => {
  // The owner is the last to go, so the household closes with them.
  await deleteAccount(memberPage)
  await deleteAccount(ownerPage)

  await sendLogIn(ownerPage, OWNER)
  await ownerPage.getByRole('alert').filter({ hasText: 'Wrong email or password.' }).waitFor()
})
