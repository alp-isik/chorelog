// The Stats page through the whole app with a fake API: the "Done lately"
// notes, how often each chore was done in a period, and the links to a
// chore's page and to all logs.

import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { saveToken } from '../api'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

const HOUR_MS = 60 * 60 * 1000

// Noon, some days ago on the calendar of this device.
function daysAgo(days) {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, 12).toISOString()
}

// An hour ago, or the start of today when that was yesterday.
function earlierToday() {
  const now = new Date()
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  return new Date(Math.max(now.getTime() - HOUR_MS, midnight)).toISOString()
}

function chore(id, name, lastLoggedAt, options = []) {
  return {
    id,
    name,
    basePoints: 2,
    priority: 'low',
    hasOptions: options.length > 0,
    requiresComment: false,
    category: null,
    lastLoggedAt,
    options,
  }
}

const dinner = chore(18, 'Make dinner', daysAgo(1), [
  { id: 40, label: 'Pasta', points: 2, isActive: true, lastLoggedAt: daysAgo(3) },
  { id: 41, label: 'Tacos', points: 2, isActive: true, lastLoggedAt: daysAgo(1) },
])
const tasks = [
  chore(10, 'Dishes', earlierToday()),
  dinner,
  chore(11, 'Clean the oven', daysAgo(41)),
  chore(12, 'Vacuum', daysAgo(5)),
  chore(13, 'Wash the windows', null),
  chore(14, 'Water the plants', daysAgo(12)),
  chore(15, 'Fold the clothes', new Date().toISOString()),
]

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

function setUp({ routes = {} } = {}) {
  saveToken('tok')
  const allRoutes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/tasks': { body: { tasks } },
    'GET /api/stats?period=week': { body: weekStats },
    ...routes,
  }
  const fetchMock = mockApi(allRoutes)
  renderApp('/stats')
  return { routes: allRoutes, fetchMock, user: userEvent.setup() }
}

function noteTexts() {
  const notes = screen.getByRole('heading', { name: 'Done lately' }).closest('section')
  return within(notes)
    .getAllByRole('listitem')
    .map((note) => note.textContent)
}

function countRows() {
  const section = screen.getByRole('heading', { name: 'How often' }).closest('section')
  return within(section).getAllByRole('listitem')
}

describe('done lately', () => {
  it('shows a note per logged chore, newest first, with the option of its last log', async () => {
    const { user } = setUp()

    expect(await screen.findByText('Fold the clothes')).toBeInTheDocument()
    // 4 notes first. Logged just now comes before an hour ago.
    expect(noteTexts()).toEqual([
      'Fold the clothestoday',
      'Dishestoday',
      'Make dinnerTacosyesterday',
      'Vacuum5 days ago',
    ])

    const more = screen.getByRole('button', { name: 'Show all 6' })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    await user.click(more)
    // The chore never logged has no note.
    expect(noteTexts()).toHaveLength(6)
    expect(noteTexts().slice(4)).toEqual([
      'Water the plants12 days ago',
      'Clean the oven41 days ago',
    ])
    expect(screen.getByRole('button', { name: 'Show fewer' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
  })

  it('says what shows there when nothing was logged yet', async () => {
    setUp({ routes: { 'GET /api/tasks': { body: { tasks: [chore(13, 'Vacuum', null)] } } } })

    expect(
      await screen.findByText('When a chore is logged, the day it was last done shows here.'),
    ).toBeInTheDocument()
  })
})

describe('how often', () => {
  it('has the h1 Stats, and the periods from big to small with Week picked', async () => {
    setUp()

    expect(await screen.findByRole('heading', { level: 1, name: 'Stats' })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Stats - ChoreLog'))
    const group = screen.getByRole('group', { name: 'Show stats for' })
    expect(
      within(group)
        .getAllByRole('radio')
        .map((radio) => radio.labels[0].textContent),
    ).toEqual(['All', 'Year', 'Month', 'Week', 'Last week', 'Dates'])
    expect(within(group).getByRole('radio', { name: 'Week' })).toBeChecked()
    expect(within(group).getByRole('radio', { name: 'Dates' }).labels[0]).toHaveAttribute(
      'title',
      'Dates',
    )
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

describe('the ways out of Stats', () => {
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

    await user.click(screen.getByRole('link', { name: 'Back to Stats' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Stats' })).toHaveFocus()
    expect(screen.getByRole('radio', { name: 'Month' })).toBeChecked()
  })

  it('is as it was left after Back: the open list and the place on the page', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo')
    const { user } = setUp({ routes: choreRoutes })
    await user.click(await screen.findByRole('button', { name: /^Show all/ }))
    const shown = noteTexts()
    window.scrollY = 640
    fireEvent.scroll(window)

    await user.click(screen.getByRole('link', { name: /^Dishes ?today$/ }))
    await screen.findByRole('heading', { level: 1, name: 'Dishes' })
    window.scrollY = 0
    await user.click(screen.getByRole('link', { name: 'Back to Stats' }))

    await screen.findByRole('heading', { level: 1, name: 'Stats' })
    expect(noteTexts()).toEqual(shown)
    expect(scrollTo).toHaveBeenLastCalledWith(0, 640)
  })

  it('a note opens the page of the chore', async () => {
    const { user } = setUp({ routes: choreRoutes })

    await user.click(await screen.findByRole('link', { name: /^Dishes ?today$/ }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Dishes' })).toBeInTheDocument()
  })

  it('keeps the focus on a picked period', async () => {
    const { user } = setUp({ routes: choreRoutes })

    await user.click(await screen.findByRole('radio', { name: 'Month' }))

    expect(screen.getByRole('radio', { name: 'Month' })).toHaveFocus()
  })

  it('has a link to all logs', async () => {
    setUp()

    expect(await screen.findByRole('link', { name: 'All logs' })).toHaveAttribute(
      'href',
      '/stats/logs',
    )
  })
})
