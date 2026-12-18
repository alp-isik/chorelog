// The How often page through the whole app with a fake API: how often each chore
// was done in a period, the way to a chore's page and the way back.

import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { saveToken } from '../api'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

// This week so far: Dishes 5, 2 more than the same part of last week. Make
// dinner 2, as many as before. Vacuum 0, 1 the week before.
const weekStats = {
  period: 'week',
  since: '2026-12-13T23:00:00.000Z',
  until: null,
  timeZone: 'Europe/Oslo',
  previous: { since: '2026-12-06T23:00:00.000Z', until: '2026-12-11T09:00:00.000Z' },
  chores: [
    { id: 10, name: 'Dishes', times: 5, previousTimes: 3 },
    { id: 18, name: 'Make dinner', times: 2, previousTimes: 2 },
    { id: 12, name: 'Vacuum', times: 0, previousTimes: 1 },
  ],
}

function setUp({ path = '/stats/how-often?period=week', routes = {} } = {}) {
  saveToken('tok')
  const allRoutes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/stats?period=week': { body: weekStats },
    ...routes,
  }
  const fetchMock = mockApi(allRoutes)
  renderApp(path)
  return { routes: allRoutes, fetchMock, user: userEvent.setup() }
}

function countRows() {
  return within(screen.getByRole('main')).getAllByRole('listitem')
}

describe('how often', () => {
  it('has the h1, a way back, the Stats tab open, and the periods from big to small with All picked', async () => {
    setUp({
      path: '/stats/how-often',
      routes: {
        'GET /api/stats?period=all': {
          body: { ...weekStats, period: 'all', since: null, previous: null },
        },
      },
    })

    expect(await screen.findByRole('heading', { level: 1, name: 'How often' })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('How often - ChoreLog'))
    expect(screen.getByRole('link', { name: 'Back to Stats' })).toHaveAttribute('href', '/stats')
    const bar = within(screen.getByRole('navigation', { name: 'Main' }))
    expect(bar.getByRole('link', { name: 'Stats' })).toHaveAttribute('aria-current', 'page')
    const group = screen.getByRole('group', { name: 'Show stats for' })
    expect(
      within(group)
        .getAllByRole('radio')
        .map((radio) => radio.labels[0].textContent),
    ).toEqual(['All', 'Year', 'Month', 'Week', 'Last week', 'Dates'])
    expect(within(group).getByRole('radio', { name: 'All' })).toBeChecked()
    expect(within(group).getByRole('radio', { name: 'Dates' }).labels[0]).toHaveAttribute(
      'title',
      'Dates',
    )
  })

  it('opens on the period that was picked last', async () => {
    const allStats = { ...weekStats, period: 'all', since: null, previous: null }
    const { user } = setUp({
      path: '/stats/how-often',
      routes: { 'GET /api/stats?period=all': { body: allStats } },
    })
    await user.click(await screen.findByRole('radio', { name: 'Week' }))

    await user.click(screen.getByRole('link', { name: 'Back to Stats' }))
    await user.click(await screen.findByRole('link', { name: 'How often' }))

    expect(await screen.findByRole('radio', { name: 'Week' })).toBeChecked()
  })

  it('lists each chore most first, with the change', async () => {
    setUp()

    expect(
      await screen.findByText(
        /^Since Monday.*14.* 7 chores done, 1 more than the same part of last week\.$/,
      ),
    ).toBeInTheDocument()
    expect(countRows().map((row) => row.textContent)).toEqual([
      'Dishes5 times+2, 2 more than the same part of last week',
      'Make dinner2 timessame, the same as the same part of last week',
      'Vacuum0 times−1, 1 fewer than the same part of last week',
    ])
  })

  it('loads another period from the buttons, with no change for All', async () => {
    const allStats = {
      ...weekStats,
      period: 'all',
      since: null,
      previous: null,
      chores: [{ ...weekStats.chores[0], times: 40, previousTimes: null }],
    }
    const { fetchMock, user } = setUp({
      routes: { 'GET /api/stats?period=all': { body: allStats } },
    })
    await screen.findByText(/7 chores done/)

    await user.click(screen.getByRole('radio', { name: 'All' }))

    expect(await screen.findByText('Every log so far. 40 chores done.')).toBeInTheDocument()
    expect(countRows().map((row) => row.textContent)).toEqual(['Dishes40 times'])
    expect(sentBodies(fetchMock, 'GET', '/api/stats?period=all')).toHaveLength(1)
  })

  it('keeps the old numbers with a loading sign while another period loads', async () => {
    let answer
    const { user } = setUp({
      routes: { 'GET /api/stats?period=month': () => new Promise((resolve) => (answer = resolve)) },
    })
    await screen.findByText(/7 chores done/)

    await user.click(screen.getByRole('radio', { name: 'Month' }))

    expect(await findMessage('status', 'Loading…')).toBeInTheDocument()
    expect(screen.getByText(/7 chores done/)).toBeInTheDocument()
    answer({ body: { ...weekStats, period: 'month', chores: [weekStats.chores[0]] } })
    expect(await screen.findByText(/5 chores done/)).toBeInTheDocument()
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument()
  })

  it('shows last week from its own button', async () => {
    const { user } = setUp({
      routes: {
        'GET /api/stats?period=last-week': {
          body: {
            ...weekStats,
            period: 'last-week',
            since: '2026-12-06T23:00:00.000Z',
            until: '2026-12-13T23:00:00.000Z',
            chores: [{ id: 10, name: 'Dishes', times: 9, previousTimes: 4 }],
          },
        },
      },
    })

    await user.click(await screen.findByRole('radio', { name: 'Last week' }))

    expect(await screen.findByText(/9 chores done/)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Last week' })).toBeChecked()
  })

  it('compares a range of days with as many days before it', async () => {
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' })
    const [year, month, day] = today.split('-').map(Number)
    const dayKey = (days) =>
      new Date(Date.UTC(year, month - 1, day - days)).toISOString().slice(0, 10)
    const path = `/api/stats?period=range&from=${dayKey(6)}&to=${dayKey(0)}`
    const rangeStats = {
      ...weekStats,
      period: 'range',
      since: '2026-12-11T23:00:00.000Z',
      until: '2026-12-18T23:00:00.000Z',
      chores: [weekStats.chores[2]],
    }
    const { user } = setUp({ routes: { [`GET ${path}`]: { body: rangeStats } } })
    await screen.findByText(/7 chores done/)

    await user.click(screen.getByRole('radio', { name: 'Dates' }))

    expect(
      await screen.findByText(
        /^From Saturday.*12.*to Friday.*18.* 0 chores done, 1 fewer than the 7 days before\.$/,
      ),
    ).toBeInTheDocument()
  })

  it('says so when nothing was logged in the period, and links to the chores', async () => {
    const { user } = setUp({
      routes: { 'GET /api/stats?period=week': { body: { ...weekStats, chores: [] } } },
    })

    expect(await screen.findByText('Nothing logged yet this week.')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Log a chore' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Chores' })).toBeInTheDocument()
  })

  it('shows the error and loads again on "Try again"', async () => {
    const { routes, user } = setUp({
      routes: {
        'GET /api/stats?period=week': {
          status: 503,
          body: { error: 'The database is not available.' },
        },
      },
    })

    expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()
    routes['GET /api/stats?period=week'] = { body: weekStats }
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText(/7 chores done/)).toBeInTheDocument()
  })
})

describe('the page of a chore', () => {
  const dishesStats = {
    chore: { id: 10, name: 'Dishes', isActive: true, category: null },
    period: 'month',
    since: '2026-11-30T23:00:00.000Z',
    until: null,
    timeZone: 'Europe/Oslo',
    times: 0,
    people: [],
    options: [],
    days: [{ day: '2026-12-18', people: [] }],
  }
  const choreRoutes = {
    'GET /api/stats?period=month': { body: { ...weekStats, period: 'month' } },
    'GET /api/stats/chores/10?period=month': { body: dishesStats },
    'GET /api/stats/chores/10?period=week': { body: { ...dishesStats, period: 'week' } },
    'GET /api/tasks/10/completions': { body: { completions: [], next: null } },
  }

  it('a row opens the page of the chore with the picked period, and back keeps it', async () => {
    const { user } = setUp({ routes: choreRoutes })
    await user.click(await screen.findByRole('radio', { name: 'Month' }))

    await user.click(await screen.findByRole('link', { name: /^Dishes ?5 times/ }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Dishes' })).toHaveFocus()
    expect(await screen.findByRole('radio', { name: 'Month' })).toBeChecked()

    await user.click(screen.getByRole('link', { name: 'Back to How often' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'How often' })).toHaveFocus()
    expect(screen.getByRole('radio', { name: 'Month' })).toBeChecked()
  })

  it('comes back to the same place on the page', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo')
    const { user } = setUp({ routes: choreRoutes })
    const row = await screen.findByRole('link', { name: /^Dishes ?5 times/ })
    window.scrollY = 640
    fireEvent.scroll(window)

    await user.click(row)
    await screen.findByRole('heading', { level: 1, name: 'Dishes' })
    window.scrollY = 0
    await user.click(screen.getByRole('link', { name: 'Back to How often' }))

    await screen.findByRole('heading', { level: 1, name: 'How often' })
    expect(scrollTo).toHaveBeenLastCalledWith(0, 640)
  })

  it('keeps the focus on a picked period', async () => {
    const { user } = setUp({ routes: choreRoutes })

    await user.click(await screen.findByRole('radio', { name: 'Month' }))

    expect(screen.getByRole('radio', { name: 'Month' })).toHaveFocus()
  })
})
