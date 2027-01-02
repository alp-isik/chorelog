// A tap on the open tab loads its page again, on every tab. Through the whole app with a fake
// API.

import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, emptyChart, mockApi, renderApp } from '../test/helpers'

const MONTH_POINTS = '/api/household/points?period=month'
const WEEK_POINTS = '/api/household/points?period=week'
const CHART = '/api/stats/chart?period=month'
const YEAR_CHART = '/api/stats/chart?period=year'
const LOGS = '/api/logs/page'
// The days of the logs on History.
const LOG_DAYS = /\?from=.*/

async function openTab(path, name) {
  markLogin()
  const fetchMock = mockApi({
    'GET /api/auth/me': { body: { user: alpInFlat } },
    [`GET ${WEEK_POINTS}`]: {
      body: { period: 'week', since: null, timeZone: 'UTC', members: [] },
    },
    [`GET ${YEAR_CHART}`]: { body: emptyChart() },
  })
  renderApp(path)
  const tabs = within(await screen.findByRole('navigation', { name: 'Main' }))
  const loadsOf = (url) =>
    fetchMock.mock.calls.filter(([called]) => called.replace(LOG_DAYS, '') === url).length
  return { user: userEvent.setup(), tab: tabs.getByRole('link', { name }), loadsOf }
}

it.each([
  ['Chores', '/', ['/api/chores', MONTH_POINTS]],
  ['Points', '/points', [MONTH_POINTS, '/api/household/streaks', '/api/household/winners']],
  ['History', '/history', ['/api/household', CHART, LOGS]],
  ['People', '/people', ['/api/household', '/api/days-off']],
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
  const { user, loadsOf } = await openTab('/history', 'History')
  const periods = await screen.findByRole('combobox', { name: 'Show history for' })
  const before = loadsOf('/api/household')

  await user.selectOptions(periods, 'year')
  await waitFor(() => expect(loadsOf(YEAR_CHART)).toBe(1))
  await act(async () => {})

  expect(loadsOf('/api/household')).toBe(before)
})
