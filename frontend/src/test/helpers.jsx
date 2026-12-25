// Shared test tools: test users, a fake API and the whole app in a test router.

import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import App from '../App'
import { AuthProvider } from '../auth/AuthProvider'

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

// Chores, Points, People and Stats load these. Tests that don't care about them get empty lists.
const defaultRoutes = {
  'POST /api/auth/logout': { status: 204, body: null },
  'GET /api/tasks': { body: { tasks: [] } },
  'GET /api/completions/page': { body: { completions: [], next: null } },
  'GET /api/completions/months': { body: { months: [] } },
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
  const fetchMock = vi.fn(async (url, options = {}) => {
    const key = `${options.method ?? 'GET'} ${url.replace(SENT_ID, '/complete/:requestId')}`
    const route = routes[key] ?? defaultRoutes[key] ?? (SENT_ID.test(url) ? notSaved : undefined)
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

export function renderApp(path = '/') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
}
