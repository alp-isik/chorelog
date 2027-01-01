// Shared test tools: test users, a fake API and the whole app in a test router.

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import { forgetAnswers } from '../api/lastAnswers'
import App from '../App'
import { AuthProvider } from '../auth/AuthProvider'
import BackButton from './BackButton'

export const alp = {
  id: 1,
  username: 'Alp',
  email: 'alp@test.com',
  role: null,
  color: null,
  groupId: null,
  group: null,
}

export const alpInFlat = {
  ...alp,
  role: 'member',
  color: 'blue',
  groupId: 3,
  group: { id: 3, name: 'Flat 4B', timeZone: 'Europe/Oslo' },
}

// The answer of /stats/chart for a month with one person and nothing done.
export function emptyChart(changes = {}) {
  const day = (number) => `2026-12-${String(number).padStart(2, '0')}`
  return {
    period: 'month',
    from: day(1),
    to: day(31),
    today: day(31),
    timeZone: 'Europe/Oslo',
    step: 'day',
    firstDay: day(1),
    earlier: null,
    later: null,
    max: 0,
    buckets: Array.from({ length: 31 }, (_, index) => ({
      from: day(index + 1),
      to: day(index + 1),
      days: 1,
    })),
    people: [],
    winners: [],
    ...changes,
  }
}

// Chores, Points, People and History load these. Tests that don't care about them get empty lists.
const defaultRoutes = {
  'POST /api/auth/logout': { status: 204, body: null },
  'GET /api/tasks': { body: { tasks: [] } },
  'GET /api/tasks/archived': { body: { tasks: [] } },
  'GET /api/completions/page': { body: { completions: [], next: null } },
  'GET /api/stats/chart?period=month': { body: emptyChart() },
  'GET /api/days-off': { body: { daysOff: [] } },
  'GET /api/rooms': { body: { floors: [], rooms: [] } },
  'GET /api/group': {
    body: {
      group: {
        id: 3,
        name: 'Flat 4B',
        timeZone: 'Europe/Oslo',
        inviteCode: null,
        members: [{ id: 1, username: 'Alp', role: 'member', color: 'blue' }],
      },
    },
  },
  'GET /api/group/streaks': { body: { timeZone: 'Europe/Oslo', members: [] } },
  'GET /api/group/winners': { body: { timeZone: 'Europe/Oslo', months: [] } },
  'GET /api/completions?days=30': { body: { completions: [] } },
  'GET /api/group/points?period=all': {
    body: { period: 'all', since: null, timeZone: 'UTC', members: [] },
  },
  'GET /api/group/points?period=month': {
    body: { period: 'month', since: null, timeZone: 'UTC', members: [] },
  },
}

const SENT_ID = /\/complete\/\w+$/
const notSaved = { body: { completion: null, sameDay: null } }

// routes: { 'GET /api/auth/me': { status, body } }. An answer can also be a
// function of the request options, which may return a promise for a slow
// answer. Tests can change the object later; the fake fetch reads it on
// every call. The random id at the end of "was this log saved" is :requestId, and by default
// the answer is no.
export function mockApi(routes) {
  // History asks for the logs of its days: they are the same logs, unless a test says others.
  const logsOfDays = (url) =>
    url.startsWith('/api/completions/page?from=')
      ? (routes['GET /api/completions/page'] ?? defaultRoutes['GET /api/completions/page'])
      : undefined
  const fetchMock = vi.fn(async (url, options = {}) => {
    const key = `${options.method ?? 'GET'} ${url.replace(SENT_ID, '/complete/:requestId')}`
    const route =
      routes[key] ??
      defaultRoutes[key] ??
      logsOfDays(url) ??
      (SENT_ID.test(url) ? notSaved : undefined)
    const answer = typeof route === 'function' ? await route(options, url) : route
    if (!answer) {
      throw new TypeError(`No fake answer for ${key}`)
    }
    const status = answer.status ?? 200
    return { ok: status < 400, status, json: async () => answer.body }
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function callsTo(fetchMock, method, url) {
  return fetchMock.mock.calls
    .filter(
      ([calledUrl, options = {}]) => calledUrl === url && (options.method ?? 'GET') === method,
    )
    .map(([, options]) => (options.body ? JSON.parse(options.body) : undefined))
}

// The JSON body of every call to one method and URL, in order. Without the
// random requestId of a new log or chore: see sentIds.
export function sentBodies(fetchMock, method, url) {
  return callsTo(fetchMock, method, url).map((body) => {
    if (!body) {
      return body
    }
    const { requestId: _, ...rest } = body
    return rest
  })
}

// The requestId of every POST to one URL, in order.
export function sentIds(fetchMock, url) {
  return callsTo(fetchMock, 'POST', url).map((body) => body.requestId)
}

// A tap with a finger: it has a place on the screen. fireEvent.click alone is
// like a click from the keyboard (detail 0). jsdom draws no page, so it can't say what is under
// a finger: here the element stays there as long as it is on the page.
export function tapAt(element, clientX = 100, clientY = 100) {
  document.elementFromPoint = () => (element.isConnected ? element : null)
  fireEvent.click(element, { clientX, clientY, detail: 1 })
}

const windowWidth = new EventTarget()

// The window of the app, before renderApp: narrow, like in every test that says nothing else, or wide enough
// for the page of a computer (browser/useIsWide.js). jsdom draws nothing, so this changes only which parts
// are there. How they look: e2e/.
export function onAPhone() {
  setWide(false)
}

export function onAComputer() {
  setWide(true)
}

// After renderApp, in act(): the window gets another size.
function setWide(isWide) {
  vi.stubGlobal('matchMedia', (query) => {
    const isWidth = query.includes('64rem')
    return Object.assign(isWidth ? windowWidth : new EventTarget(), { matches: isWide && isWidth })
  })
  windowWidth.dispatchEvent(new Event('change'))
}

// The alert and status lines stay on the page and only their text changes,
// so a page can have several, most of them empty. Waits for the one with
// the text. role: 'alert' or 'status'. text: a part of the words, or a pattern. A no-break
// space counts as a space, as it looks the same.
export function findMessage(role, text) {
  return waitFor(() => {
    const found = screen.getAllByRole(role).find((element) => {
      const words = element.textContent.replace(/\s/g, ' ')
      return text instanceof RegExp ? text.test(words) : words.includes(text)
    })
    if (!found) {
      throw new Error(`No ${role} says "${text}".`)
    }
    return found
  })
}

// Acts like a browser that blocks site data: every localStorage call throws.
// setup.js puts localStorage back after each test.
export function blockSiteData() {
  const blocked = () => {
    throw new DOMException('Site data is blocked.', 'SecurityError')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked)
}

const backButton = { current: null }

// Opens the app like a new page load: with no answers from before. path: an address, or
// { pathname, state } for one with location state.
export function renderApp(path = '/') {
  forgetAnswers()
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
      <BackButton pressRef={backButton} />
    </MemoryRouter>,
  )
}

// One step back in the app that renderApp opened.
export function goBack() {
  act(() => backButton.current())
}
