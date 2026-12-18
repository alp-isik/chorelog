// The profile page: your points and place, streak, usual chores, the link to
// your logs, and the gear to the account settings. Through the whole app with a
// fake API. The account settings are in AccountSettingsPage.test.jsx.

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { saveToken } from '../api'
import { alpInFlat, findMessage, mockApi, renderApp } from '../test/helpers'

const HOUR_MS = 60 * 60 * 1000
const dishes = { id: 10, name: 'Dishes', isActive: true }
const bins = { id: 11, name: 'Take out bins', isActive: true }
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
    expect(within(week).getByText('Chores done').nextSibling).toHaveTextContent('2')
  })

  it('counts an amount of 3 as 3 chores done, in the total and in your usual', async () => {
    setUp({
      logs: [
        { ...logOf(alp, bins, 1, 12), quantity: 3 },
        logOf(alp, bins, 30),
        { ...logOf(mia, bins, 31, 20), quantity: 5 },
      ],
    })

    await screen.findByRole('heading', { name: 'Your usual' })
    const total = within(section('Points this week')).getByText('Chores done').nextSibling
    expect(total).toHaveTextContent(/^4$/)
    const usual = within(section('Your usual')).getAllByRole('listitem')
    expect(usual.map((item) => item.textContent)).toEqual(['Take out bins4 times'])
  })

  it('says "No points yet" instead of a place when you have no points', async () => {
    setUp({
      routes: { 'GET /api/group/points?period=week': points('week', 0, 0) },
    })

    await screen.findByRole('heading', { name: 'Points this week' })
    const week = section('Points this week')
    expect(week).toHaveTextContent('0 pts')
    expect(week).toHaveTextContent('No points yet this week.')
    expect(week).not.toHaveTextContent('1st of 2')
  })

  it('shows your usual chores: yours, logged twice or more', async () => {
    setUp({
      logs: [
        logOf(alp, dishes, 1),
        logOf(mia, bins, 2),
        logOf(alp, bins, 3),
        logOf(alp, dishes, 50),
      ],
    })

    await screen.findByRole('heading', { name: 'Your usual' })
    // The counts are of 30 days, not of all time.
    expect(section('Your usual')).toHaveTextContent('last 30 days')
    const usual = within(section('Your usual')).getAllByRole('listitem')
    // Take out bins only once: not usual yet.
    expect(usual.map((item) => item.textContent)).toEqual(['Dishes2 times'])
  })

  it('has your usual chores in the order of the chores page', async () => {
    localStorage.setItem('chorelog.usual', JSON.stringify({ 1: [11, 10] }))
    setUp({
      logs: [1, 2, 3]
        .map((hours) => logOf(alp, dishes, hours))
        .concat([4, 5].map((hours) => logOf(alp, bins, hours))),
    })

    await screen.findByRole('heading', { name: 'Your usual' })
    const usual = within(section('Your usual')).getAllByRole('listitem')
    expect(usual.map((item) => item.textContent)).toEqual(['Take out bins2 times', 'Dishes3 times'])
  })

  it('opens all logs with you picked, and the arrow there comes back', async () => {
    const { user } = setUp({
      routes: {
        'GET /api/completions/page?userId=1': {
          body: { completions: [logOf(alp, dishes, 1)], next: null },
        },
      },
    })

    await user.click(await screen.findByRole('link', { name: 'All your logs' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'All logs' })).toHaveFocus()
    expect(await screen.findByRole('radio', { name: 'You' })).toBeChecked()

    await user.click(screen.getByRole('link', { name: 'Back to profile' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Alp' })).toHaveFocus()
  })

  it('leaves an archived chore out of your usual, like the chores page', async () => {
    const mop = { id: 12, name: 'Mop', isActive: false }
    setUp({
      logs: [
        logOf(alp, mop, 1),
        logOf(alp, mop, 2),
        logOf(alp, mop, 3),
        logOf(alp, dishes, 4),
        logOf(alp, dishes, 5),
      ],
    })

    await screen.findByRole('heading', { name: 'Your usual' })
    const usual = within(section('Your usual')).getAllByRole('listitem')
    expect(usual.map((item) => item.textContent)).toEqual(['Dishes2 times'])
    // Its logs still count as chores done.
    const total = within(section('Points this week')).getByText('Chores done').nextSibling
    expect(total).toHaveTextContent(/^5$/)
  })

  it('counts a streak of today and yesterday', async () => {
    setUp({ logs: [logOf(alp, dishes, 0), logOf(alp, dishes, 24), logOf(mia, dishes, 48)] })

    expect(await screen.findByText('2 days in a row')).toBeInTheDocument()
  })

  it('says what will show when you have no logs yet', async () => {
    setUp({ logs: [logOf(mia, dishes, 1)] })

    expect(await screen.findByText(/No streak yet/)).toBeInTheDocument()
    expect(
      screen.getByText('The chores you log twice or more in 30 days show up here.'),
    ).toBeInTheDocument()
  })

  it('shows the error and loads again on "Try again"', async () => {
    const { routes, user } = setUp({
      routes: {
        'GET /api/completions': { status: 503, body: { error: 'The database is not available.' } },
      },
    })

    expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()
    routes['GET /api/completions'] = { body: { completions: [] } }
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText(/No streak yet/)).toBeInTheDocument()
  })

  it('opens the account settings from the gear by your name, with no account forms here', async () => {
    const { user } = setUp()

    await screen.findByRole('heading', { name: 'Points this week' })
    expect(screen.queryByRole('textbox', { name: 'Your name' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete account' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Account settings' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Account settings' })).toHaveFocus()
    expect(document.title).toBe('Account settings - ChoreLog')
    expect(screen.getByRole('textbox', { name: 'Your name' })).toHaveValue('Alp')
  })
})
