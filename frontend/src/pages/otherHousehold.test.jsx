// A person who joined another household on another device, while the app is open here: each page waits
// for the data of the new one.

import { act, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp } from '../test/helpers'

const treehouse = { ...alpInFlat.group, id: 99, name: 'Treehouse' }
const noLogs = { body: { completions: [], next: null } }
const noNumbers = { period: 'all', since: null, until: null, timeZone: 'Europe/Oslo', times: 0 }
const days = Array.from({ length: 10 }, (_, index) => ({ day: `2026-12-1${index}`, people: [] }))

const answers = {
  'GET /api/stats?period=all': { body: { ...noNumbers, chores: [] } },
  'GET /api/rooms/stats': { body: { floors: [], rooms: [], hasOlderLogs: false } },
  'GET /api/stats/chores/18?period=all': {
    body: {
      ...noNumbers,
      chore: { id: 18, name: 'Dishes', isActive: true, category: null },
      people: [{ id: 1, username: 'Alp', isMember: true, lastLoggedAt: null, times: 0 }],
      options: [],
      days,
    },
  },
  'GET /api/tasks/18/completions?period=all': noLogs,
  'GET /api/tasks/18/completions?period=day': noLogs,
}

it.each([
  ['/', 'Chores'],
  ['/points', 'Points'],
  ['/history', 'History'],
  ['/history/how-often', 'How often'],
  ['/history/rooms', 'Rooms'],
  ['/history/chores/18', 'Dishes'],
  ['/people', 'People'],
  ['/people/settings', 'Settings'],
])('%s stays open', async (path, title) => {
  markLogin()
  const fetchMock = mockApi({ 'GET /api/auth/me': { body: { user: alpInFlat } }, ...answers })
  renderApp(path)
  await screen.findByRole('heading', { level: 1, name: title })
  // All that the page loads is there.
  await act(() => new Promise((done) => setTimeout(done, 50)))

  // The user comes at once, and all the rest is slow.
  const user = { ...alpInFlat, groupId: 99, group: treehouse }
  fetchMock.mockImplementation((url) =>
    url === '/api/auth/me'
      ? Promise.resolve({ ok: true, status: 200, json: async () => ({ user }) })
      : new Promise(() => {}),
  )
  await act(async () => void document.dispatchEvent(new Event('visibilitychange')))

  await findMessage('alert', 'You are not in Flat 4B any more.')
  expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
})
