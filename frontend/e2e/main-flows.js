// The main flows of the app in a real Chrome, on a phone screen: register, start a household, join it
// with the invite code, log a chore, Undo, and delete both accounts. Node's test runner runs it.
//
// Run it with the API on (npm start in backend/) after npm run build: npm run test:flows
// Each run makes 2 new accounts (flow-owner-<time> and flow-member-<time>) and deletes them at the end.
// The API allows 10 new accounts per address in 15 minutes, so run it at most 5 times in that time.

import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const RUN = Date.now()
const PASSWORD = 'flow-check-1234'
const OWNER = { name: `Owner ${RUN % 100000}`, email: `flow-owner-${RUN}@test.com` }
const MEMBER = { name: `Member ${RUN % 100000}`, email: `flow-member-${RUN}@test.com` }
const HOUSEHOLD_NAME = `Flow check ${RUN % 100000}`
// A starter chore: 2 points at medium priority (x2), so one log is worth 4 points
// (backend/data/choreLists.js).
const CHORE = 'Tidy the kitchen'
const CHORE_POINTS = 4
const INVITE_CODE = /^[A-Z0-9]{8}$/

let server
let browser
let baseUrl
let ownerPage
let memberPage
let inviteCode

async function newPhonePage() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  return context.newPage()
}

async function register(page, person) {
  await page.goto(baseUrl + '/register')
  await page.getByLabel('Your name').fill(person.name)
  await page.getByLabel('Email').fill(person.email)
  await page.getByLabel(/^Password/).fill(PASSWORD)
  await page.getByRole('button', { name: 'Make an account' }).click()
  await page.waitForURL(baseUrl + '/start')
}

// The points of a member this week, as the Household page shows them.
async function weekPoints(page, person) {
  await page.goto(baseUrl + '/household')
  const row = page.getByRole('list', { name: 'Points' }).getByRole('listitem')
  const text = await row.filter({ hasText: person.name }).textContent()
  return Number(text.match(/(\d+) pts/)[1])
}

async function deleteAccount(page) {
  await page.goto(baseUrl + '/profile')
  await page.getByRole('button', { name: 'Delete account' }).click()
  await page.getByLabel('Current password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Delete my account' }).click()
  await page.waitForURL(baseUrl + '/login')
}

before(async () => {
  server = await preview({ preview: { port: 4174, strictPort: true }, logLevel: 'silent' })
  baseUrl = server.resolvedUrls.local[0].replace(/\/$/, '')
  const health = await fetch(baseUrl + '/api/health').catch(() => null)
  if (health === null || !health.ok) {
    throw new Error('The API does not answer. Start it first: npm start in backend/.')
  }
  browser = await chromium.launch({ channel: 'chrome' })
  ownerPage = await newPhonePage()
  memberPage = await newPhonePage()
})

after(async () => {
  await browser?.close()
  await server?.close()
})

test('an owner registers, starts a household and gets an invite code', async () => {
  await register(ownerPage, OWNER)
  await ownerPage.getByLabel('Household name').fill(HOUSEHOLD_NAME)
  await ownerPage.getByRole('button', { name: 'Start household' }).click()
  inviteCode = await ownerPage.getByText(INVITE_CODE).textContent()

  await ownerPage.getByRole('button', { name: 'Go to my household' }).click()
  await ownerPage.waitForURL(baseUrl + '/')
  await ownerPage.getByRole('button', { name: `Log ${CHORE}` }).waitFor()
})

test('a second person joins the household with the invite code', async () => {
  await register(memberPage, MEMBER)
  await memberPage.getByLabel('Invite code').fill(inviteCode)
  await memberPage.getByRole('button', { name: 'Join household' }).click()
  await memberPage.waitForURL(baseUrl + '/')

  await memberPage.goto(baseUrl + '/household')
  await memberPage.getByText(HOUSEHOLD_NAME).first().waitFor()
  await memberPage.getByRole('listitem').filter({ hasText: OWNER.name }).waitFor()
})

test('a log adds its points, and Undo takes them back', async () => {
  await ownerPage.goto(baseUrl + '/')
  await ownerPage
    .getByRole('button', { name: `Log ${CHORE}` })
    .first()
    .click()
  await ownerPage
    .getByRole('status')
    .filter({ hasText: `Logged ${CHORE}, +${CHORE_POINTS}` })
    .waitFor()
  assert.equal(await weekPoints(ownerPage, OWNER), CHORE_POINTS)

  await ownerPage.goto(baseUrl + '/')
  await ownerPage
    .getByRole('button', { name: `Log ${CHORE}` })
    .first()
    .click()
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

  await ownerPage.getByLabel('Email').fill(OWNER.email)
  await ownerPage.getByLabel(/^Password/).fill(PASSWORD)
  await ownerPage.getByRole('button', { name: /^Log in/ }).click()
  await ownerPage.getByRole('alert').filter({ hasText: 'Wrong email or password.' }).waitFor()
})
