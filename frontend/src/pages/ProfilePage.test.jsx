// The profile page: your points and place, streak, usual chores, your own
// logs, the name change and log out. Through the whole app with a fake API.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getToken, saveToken } from '../api'
import { alpInFlat, mockApi, renderApp, sentBodies } from '../test/helpers'

const HOUR_MS = 60 * 60 * 1000
const dishes = { id: 10, name: 'Dishes' }
const bins = { id: 11, name: 'Take out bins' }
const mia = { id: 2, username: 'Mia', role: 'owner' }
const alp = { id: 1, username: 'Alp', role: 'member' }

function points(period, alpPoints, miaPoints) {
  return {
    body: {
      period,
      since: null,
      timeZone: 'Europe/Oslo',
      members: [
        { id: 2, username: 'Mia', points: miaPoints },
        { id: 1, username: 'Alp', points: alpPoints },
      ].sort((a, b) => b.points - a.points),
    },
  }
}

let nextId = 1
function logOf(user, task, hoursAgo, pointsEarned = 4) {
  const at = new Date(Date.now() - hoursAgo * HOUR_MS).toISOString()
  nextId += 1
  return {
    id: nextId,
    task,
    option: null,
    quantity: 1,
    user,
    pointsEarned,
    completedAt: at,
    createdAt: at,
  }
}

function setUp({ logs = [], routes: extra = {} } = {}) {
  saveToken('tok')
  const routes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/group/points?period=week': points('week', 12, 30),
    'GET /api/group/points?period=month': points('month', 40, 35),
    'GET /api/group/points?period=all': points('all', 200, 310),
    'GET /api/completions': { body: { completions: logs } },
    'GET /api/group': {
      body: {
        group: {
          id: 3,
          name: 'Flat 4B',
          timeZone: 'Europe/Oslo',
          inviteCode: null,
          members: [mia, alp],
        },
      },
    },
    ...extra,
  }
  const fetchMock = mockApi(routes)
  renderApp('/profile')
  return { routes, fetchMock, user: userEvent.setup() }
}

function section(name) {
  return screen.getByRole('heading', { name }).closest('section')
}

describe('profile page', () => {
  it('shows your points, place and totals', async () => {
    setUp({ logs: [logOf(alp, dishes, 1), logOf(mia, dishes, 2), logOf(alp, bins, 30)] })

    expect(await screen.findByRole('heading', { name: 'Alp' })).toBeInTheDocument()
    expect(screen.getByText('Member in Flat 4B')).toBeInTheDocument()
    await screen.findByRole('heading', { name: 'Points this week' })
    const week = section('Points this week')
    expect(week).toHaveTextContent('12 pts')
    expect(week).toHaveTextContent('2nd of 2 in Flat 4B')
    expect(within(week).getByText('This month').nextSibling).toHaveTextContent('40')
    expect(within(week).getByText('All time').nextSibling).toHaveTextContent('200')
    expect(within(week).getByText('Logs').nextSibling).toHaveTextContent('2')
  })

  it('shows only your own logs, newest first, and your usual chores', async () => {
    setUp({
      logs: [
        logOf(alp, dishes, 1),
        logOf(mia, bins, 2),
        logOf(alp, bins, 3),
        logOf(alp, dishes, 50),
      ],
    })

    const logs = await screen.findByRole('heading', { name: 'Your logs' })
    const items = within(logs.closest('section')).getAllByRole('listitem')
    expect(items.map((item) => item.querySelector('.font-bold').textContent)).toEqual([
      'Dishes',
      'Take out bins',
      'Dishes',
    ])
    const usual = within(section('Your usual')).getAllByRole('listitem')
    expect(usual.map((item) => item.textContent)).toEqual(['Dishes2 times', 'Take out bins1 time'])
  })

  it('counts a streak of today and yesterday', async () => {
    setUp({ logs: [logOf(alp, dishes, 0), logOf(alp, dishes, 24), logOf(mia, dishes, 48)] })

    expect(await screen.findByText('2 days in a row')).toBeInTheDocument()
  })

  it('says what will show when you have no logs yet', async () => {
    setUp({ logs: [logOf(mia, dishes, 1)] })

    expect(await screen.findByText(/No streak yet/)).toBeInTheDocument()
    expect(screen.getByText('Nothing logged yet.')).toBeInTheDocument()
    expect(screen.getByText('The chores you log most show up here.')).toBeInTheDocument()
  })

  it('changes your name and loads the user again', async () => {
    const { routes, fetchMock, user } = setUp({
      routes: { 'PATCH /api/auth/me': { body: { user: { id: 1, username: 'Alpi' } } } },
    })
    const field = await screen.findByRole('textbox', { name: 'Your name' })
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()

    await user.clear(field)
    await user.type(field, ' Alpi ')
    routes['GET /api/auth/me'] = { body: { user: { ...alpInFlat, username: 'Alpi' } } }
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('heading', { name: 'Alpi' })).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/auth/me')).toEqual([{ username: 'Alpi' }])
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument(),
    )
  })

  it('shows the error and loads again on "Try again"', async () => {
    const { routes, user } = setUp({
      routes: {
        'GET /api/completions': { status: 503, body: { error: 'The database is not available.' } },
      },
    })

    expect(await screen.findByRole('alert')).toHaveTextContent('The database is not available.')
    routes['GET /api/completions'] = { body: { completions: [] } }
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
  })

  it('logs out', async () => {
    const { user } = setUp()

    await user.click(await screen.findByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(getToken()).toBeNull()
  })
})
