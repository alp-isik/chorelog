// A tap on the open tab loads its page again, on every tab. Through the whole app with a fake
// API.

import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { saveToken } from '../api/request'
import { alpInFlat, mockApi, renderApp } from '../test/helpers'

const MONTH_POINTS = '/api/group/points?period=month'
const WEEK_POINTS = '/api/group/points?period=week'
const MONTHS = '/api/completions/months'
const LOGS = '/api/completions/page'

async function openTab(path, name) {
  saveToken('tok')
  const fetchMock = mockApi({
    'GET /api/auth/me': { body: { user: alpInFlat } },
    [`GET ${WEEK_POINTS}`]: {
      body: { period: 'week', since: null, timeZone: 'UTC', members: [] },
    },
    [`GET ${MONTHS}`]: { body: { months: ['2026-01', '2025-12'] } },
    [`GET ${LOGS}?from=2025-12-01&to=2025-12-31`]: { body: { completions: [], next: null } },
  })
  renderApp(path)
  const tabs = within(await screen.findByRole('navigation', { name: 'Main' }))
  const loadsOf = (url) => fetchMock.mock.calls.filter(([called]) => called === url).length
  return { user: userEvent.setup(), tab: tabs.getByRole('link', { name }), loadsOf }
}

it.each([
  ['Chores', '/', ['/api/tasks', MONTH_POINTS]],
  ['Points', '/points', [MONTH_POINTS, '/api/group/streaks', '/api/group/winners']],
  ['Stats', '/stats', ['/api/group', MONTHS, LOGS]],
  ['People', '/people', ['/api/group']],
])('loads %s again', async (name, path, urls) => {
  const { user, tab, loadsOf } = await openTab(path, name)
  await waitFor(() => expect(urls.map(loadsOf)).not.toContain(0))
  const before = urls.map(loadsOf)

  await user.click(tab)

  await waitFor(() => expect(urls.map(loadsOf)).toEqual(before.map((count) => count + 1)))
})

it('loads Points again after a pick, which is kept for this person', async () => {
  const { user, tab, loadsOf } = await openTab('/points', 'Points')
  await user.selectOptions(await screen.findByRole('combobox', { name: 'Show points for' }), 'week')
  await waitFor(() => expect(loadsOf(WEEK_POINTS)).toBe(1))

  await user.click(tab)

  await waitFor(() => expect(loadsOf(WEEK_POINTS)).toBe(2))
})

it('loads only what a pick changes, not the page', async () => {
  const { user, loadsOf } = await openTab('/stats', 'Stats')
  const before = loadsOf(MONTHS)

  await user.selectOptions(
    await screen.findByRole('combobox', { name: 'Show logs of the month' }),
    '2025-12',
  )
  await waitFor(() => expect(loadsOf(`${LOGS}?from=2025-12-01&to=2025-12-31`)).toBe(1))
  await act(async () => {})

  expect(loadsOf(MONTHS)).toBe(before)
})
