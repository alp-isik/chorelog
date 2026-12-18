// The Stats page through the whole app with a fake API: the "Done lately"
// notes, how often each chore was done in a period, and the log book.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { saveToken } from '../api'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

const HOUR_MS = 60 * 60 * 1000
const mia = { id: 2, username: 'Mia' }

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

// This week so far: Dishes 5 (Mia 3, Alp 2), 2 more than the same part of
// last week. Make dinner 2, as many as before: Tacos 2, and Pasta 0 (it was
// 2). Vacuum 0, 1 the week before.
const weekStats = {
  period: 'week',
  since: '2026-12-13T23:00:00.000Z',
  until: null,
  timeZone: 'Europe/Oslo',
  previous: { since: '2026-12-06T23:00:00.000Z', until: '2026-12-11T09:00:00.000Z' },
  chores: [
    {
      id: 10,
      name: 'Dishes',
      times: 5,
      previousTimes: 3,
      people: [
        { id: 2, username: 'Mia', times: 3 },
        { id: 1, username: 'Alp', times: 2 },
      ],
      options: [],
    },
    {
      id: 18,
      name: 'Make dinner',
      times: 2,
      previousTimes: 2,
      people: [{ id: 1, username: 'Alp', times: 2 }],
      options: [
        { id: 41, label: 'Tacos', times: 2, previousTimes: 0 },
        { id: 40, label: 'Pasta', times: 0, previousTimes: 2 },
      ],
    },
    { id: 12, name: 'Vacuum', times: 0, previousTimes: 1, people: [], options: [] },
  ],
}

function makeLog(id, user, createdHoursAgo) {
  const createdAt = new Date(Date.now() - createdHoursAgo * HOUR_MS).toISOString()
  return {
    id,
    task: { id: 10, name: 'Dishes' },
    option: null,
    quantity: 1,
    comment: null,
    user: { id: user.id, username: user.username },
    pointsEarned: 4,
    completedAt: createdAt,
    createdAt,
  }
}

function setUp({ user = alpInFlat, logs = [], routes = {} } = {}) {
  saveToken('tok')
  const allRoutes = {
    'GET /api/auth/me': { body: { user } },
    'GET /api/tasks': { body: { tasks } },
    'GET /api/stats?period=week': { body: weekStats },
    'GET /api/completions?days=7': { body: { completions: logs } },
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
  return within(section.querySelector('ul'))
    .getAllByRole('listitem')
    .filter((item) => item.parentElement === section.querySelector('ul'))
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
    ).toEqual(['All', 'Year', 'Month', 'Week', 'Dates'])
    expect(within(group).getByRole('radio', { name: 'Week' })).toBeChecked()
    expect(within(group).getByRole('radio', { name: 'Dates' }).labels[0]).toHaveAttribute(
      'title',
      'Dates',
    )
  })

  it('lists each chore most first, with the change, who logged it and its options', async () => {
    setUp()

    expect(
      await screen.findByText(
        /^Since Monday.*14.* 7 chores done, 1 more than the same part of last week\.$/,
      ),
    ).toBeInTheDocument()
    const rows = countRows()
    expect(rows.map((row) => row.textContent)).toEqual([
      'Dishes5 times+2, 2 more than the same part of last weekBy Mia 3, Alp 2',
      'Make dinner2 timessame, the same as the same part of last weekBy Alp 2' +
        'Tacos2 times+2, 2 more than the same part of last week' +
        'Pasta0 times−2, 2 fewer than the same part of last week',
      'Vacuum0 times−1, 1 fewer than the same part of last week',
    ])
    expect(within(rows[1]).getByRole('list', { name: 'Make dinner options' })).toBeInTheDocument()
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
    expect(countRows().map((row) => row.textContent)).toEqual(['Dishes40 timesBy Mia 3, Alp 2'])
    expect(sentBodies(fetchMock, 'GET', '/api/stats?period=all')).toHaveLength(1)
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

describe('the log book, last 7 days', () => {
  function logsLoadCount(fetchMock) {
    return sentBodies(fetchMock, 'GET', '/api/completions?days=7').length
  }

  // The API sends this name for an account that was deleted.
  it('shows the log of a deleted account as "Deleted member", with its points', async () => {
    const deletedMember = { id: 7, username: 'Deleted member' }
    setUp({ logs: [makeLog(1, deletedMember, 30)] })

    const row = (await screen.findByText('Deleted member')).closest('li')
    expect(row).toHaveTextContent('Deleted member Dishes')
    expect(row).toHaveTextContent('+4 pts')
  })

  it('a member can undo only their own logs from the last 24 hours', async () => {
    setUp({ logs: [makeLog(1, alpInFlat, 1), makeLog(2, mia, 1), makeLog(3, alpInFlat, 25)] })

    expect(await screen.findByText('Mia')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Undo/ })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Undo Dishes by Alp' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument()
  })

  it('undo deletes the log, loads the numbers again and moves the focus to the heading', async () => {
    const { routes, fetchMock, user } = setUp({ logs: [makeLog(1, alpInFlat, 1)] })
    routes['DELETE /api/completions/1'] = { body: { message: 'Completion deleted.' } }

    await user.click(await screen.findByRole('button', { name: 'Undo Dishes by Alp' }))

    await waitFor(() => expect(logsLoadCount(fetchMock)).toBe(2))
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/1')).toHaveLength(1)
    expect(sentBodies(fetchMock, 'GET', '/api/stats?period=week')).toHaveLength(2)
    expect(sentBodies(fetchMock, 'GET', '/api/tasks')).toHaveLength(2)
    expect(screen.getByRole('heading', { name: 'Last 7 days' })).toHaveFocus()
  })

  it("an admin removes someone else's log only after a confirm", async () => {
    const { routes, fetchMock, user } = setUp({
      user: { ...alpInFlat, role: 'admin' },
      logs: [makeLog(1, alpInFlat, 1), makeLog(2, mia, 1), makeLog(3, mia, 25)],
    })
    routes['DELETE /api/completions/2'] = { body: { message: 'Completion deleted.' } }

    // Your own log keeps one-tap Undo.
    expect(await screen.findByRole('button', { name: 'Undo Dishes by Alp' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Undo Dishes by Mia' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Remove/ })).toHaveLength(1)

    const remove = screen.getByRole('button', { name: 'Remove Dishes by Mia' })
    await user.click(remove)
    expect(screen.getByText("Remove Mia's Dishes? They lose 4 pts.")).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(remove).toHaveFocus()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/2')).toEqual([])

    await user.click(remove)
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    await waitFor(() => expect(logsLoadCount(fetchMock)).toBe(2))
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/2')).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'Last 7 days' })).toHaveFocus()
  })

  it('says so when nothing was logged in the last 7 days', async () => {
    setUp()

    expect(await screen.findByText('Nothing logged in the last 7 days.')).toBeInTheDocument()
  })
})
