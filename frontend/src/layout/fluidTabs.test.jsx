// Going from tab to tab: a page that was open before shows its last data at once and loads behind
// it, and fast taps send almost nothing.

import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

const POINTS = 'GET /api/household/points?period=month'
const TOO_MANY = 'Too many requests. Wait a minute and try again.'
const refusal = { status: 429, body: { error: TOO_MANY } }

const dishes = {
  id: 10,
  name: 'Dishes',
  basePoints: 2,
  priority: 'medium',
  hasOptions: false,
  requiresNote: false,
  category: null,
  options: [],
}

let now
let routes
let fetchMock
let user

const pointsOf = (points, id = 1) => ({
  body: {
    period: 'month',
    since: null,
    timeZone: 'Europe/Oslo',
    members: [
      { id, username: 'Alp', role: 'member', color: 'blue', points },
      { id: 2, username: 'Mia', role: 'owner', color: 'pink', points: 3 },
    ],
  },
})

const TODAY = { day: '2026-12-08', logged: true, off: false }
const streakOf = (streak) => ({
  body: { timeZone: 'Europe/Oslo', members: [{ id: 1, streak, longest: 4, days: [TODAY] }] },
})

beforeEach(() => {
  now = Date.now()
  vi.spyOn(Date, 'now').mockImplementation(() => now)
  markLogin()
  routes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/chores': { body: { chores: [dishes] } },
    [POINTS]: pointsOf(24),
    'GET /api/household/streaks': streakOf(2),
  }
  fetchMock = mockApi(routes)
  user = userEvent.setup()
})

async function openTab(name) {
  await user.click(screen.getByRole('link', { name }))
  return screen.findByRole('heading', { name, level: 1 })
}

// Points was open 10 seconds ago, and now Chores is. Its answer can be new by now.
async function leavePoints() {
  renderApp('/points')
  await waitFor(() => expect(main()).toHaveTextContent('24'))
  await openTab('Chores')
  await screen.findByRole('button', { name: 'Log Dishes' })
  now += 10_000
}

// Every answer waits until the test gives it.
function holdAnswer(route, answer) {
  let give
  const waiting = new Promise((resolve) => (give = () => resolve(answer)))
  routes[route] = () => waiting
  return () => act(async () => give())
}

const loads = (path) => sentBodies(fetchMock, 'GET', `/api${path}`).length
const main = () => screen.getByRole('main')

describe('a tab that was open before', () => {
  it('shows its last data at once, and then the new data', async () => {
    await leavePoints()
    const giveAnswer = holdAnswer(POINTS, pointsOf(31))
    const before = loads('/household/points?period=month')

    const heading = await openTab('Points')
    expect(main()).toHaveTextContent('24')
    expect(main()).not.toHaveTextContent('Loading…')
    await waitFor(() => expect(heading).toHaveFocus())

    await waitFor(() => expect(loads('/household/points?period=month')).toBe(before + 1))
    await giveAnswer()
    expect(main()).toHaveTextContent('31')
    expect(main()).not.toHaveTextContent('24')
  })

  it('says that it loads when something was saved since, also when it was open a second ago', async () => {
    routes['POST /api/chores/10/logs'] = () => ({
      status: 201,
      body: {
        log: {
          id: 9,
          chore: dishes,
          option: null,
          quantity: 1,
          pointsEarned: 4,
          doneAt: new Date().toISOString(),
        },
      },
    })
    await leavePoints()
    now -= 9000
    await user.click(screen.getByRole('button', { name: 'Log Dishes' }))
    await findMessage('status', 'Logged Dishes')
    const giveAnswer = holdAnswer('GET /api/household/streaks', streakOf(3))

    await openTab('Points')
    expect(await findMessage('status', 'Loading…')).toBeInTheDocument()
    await giveAnswer()
    expect(main()).not.toHaveTextContent('Loading…')
  })

  it('shows nothing of the last person after a log out', async () => {
    await leavePoints()
    await openTab('People')
    await user.click(await screen.findByRole('button', { name: 'Log out' }))
    await screen.findByRole('heading', { name: 'Log in' })

    const mia = { ...alpInFlat, id: 2, username: 'Mia', email: 'mia@test.com' }
    routes['GET /api/auth/me'] = { body: { user: mia } }
    routes['POST /api/auth/login'] = { body: { user: mia } }
    const giveAnswer = holdAnswer(POINTS, pointsOf(7))
    await user.type(screen.getByLabelText('Email'), 'mia@test.com')
    await user.type(screen.getByLabelText('Password'), 'test1234')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    await screen.findByRole('navigation', { name: 'Main' })

    await openTab('Points')
    expect(main()).toHaveTextContent('Loading…')
    expect(main()).not.toHaveTextContent('24')
    await giveAnswer()
    expect(main()).toHaveTextContent('7')
  })

  it('shows nothing of the old household to the same person in another one', async () => {
    await leavePoints()
    const household = { ...alpInFlat.household, id: 8, name: 'Cabin' }
    routes['GET /api/auth/me'] = { body: { user: { ...alpInFlat, householdId: 8, household } } }
    const giveChores = holdAnswer('GET /api/chores', {
      body: { chores: [{ ...dishes, id: 20, name: 'Chop wood' }] },
    })

    await act(async () => document.dispatchEvent(new Event('visibilitychange')))
    await waitFor(() => expect(main()).not.toHaveTextContent('Dishes'))
    await giveChores()
    expect(await screen.findByRole('button', { name: 'Log Chop wood' })).toBeInTheDocument()
  })
})

describe('fast taps on the tabs', () => {
  it('ask for no page a second time, and for the user at most once', async () => {
    renderApp('/')
    await screen.findByRole('button', { name: 'Log Dishes' })
    const visitAll = async () => {
      for (const name of ['Points', 'History', 'People', 'Chores']) {
        await openTab(name)
      }
    }
    await visitAll()
    await act(async () => {})
    const before = fetchMock.mock.calls.length

    for (let round = 0; round < 5; round += 1) {
      now += 6000
      await visitAll()
    }
    expect(fetchMock.mock.calls.length - before).toBeLessThanOrEqual(1)
  })

  it('on the open tab load the page once', async () => {
    renderApp('/points')
    await waitFor(() => expect(main()).toHaveTextContent('24'))
    for (let tap = 0; tap < 6; tap += 1) {
      now += 500
      await openTab('Points')
    }
    expect(loads('/household/points?period=month')).toBe(2)
  })
})

describe('too many requests', () => {
  it('leaves the last data on the page, and the person logged in', async () => {
    await leavePoints()
    routes[POINTS] = refusal
    routes['GET /api/auth/me'] = refusal
    const before = loads('/household/points?period=month')

    await openTab('Points')
    await waitFor(() => expect(loads('/household/points?period=month')).toBe(before + 1))
    await act(async () => {})
    expect(main()).toHaveTextContent('24')
    expect(main()).not.toHaveTextContent(TOO_MANY)
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
  })

  it('says it on a page with nothing to show, asks again only on a tap, and then works', async () => {
    routes['GET /api/household'] = refusal
    renderApp('/')
    await screen.findByRole('button', { name: 'Log Dishes' })
    await openTab('People')
    await findMessage('alert', TOO_MANY)
    await openTab('Chores')
    await openTab('People')
    await findMessage('alert', TOO_MANY)
    expect(loads('/household')).toBe(1)

    delete routes['GET /api/household']
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(main()).not.toHaveTextContent(TOO_MANY))
    expect(loads('/household')).toBe(2)
  })

  it('says it when the app opens, with a way to try again', async () => {
    routes['GET /api/auth/me'] = refusal
    renderApp('/')
    expect(await screen.findByText(TOO_MANY)).toBeInTheDocument()

    routes['GET /api/auth/me'] = { body: { user: alpInFlat } }
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
  })
})
