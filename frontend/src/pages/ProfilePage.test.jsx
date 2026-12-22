// The profile page: your name, your streak, the prizes and the gear to the
// account settings. Through the whole app with a fake API. "Your color" is in
// src/profile/ColorPicker.test.jsx, the account settings in
// AccountSettingsPage.test.jsx.

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { saveToken } from '../api/request'
import { alpInFlat, findMessage, mockApi, renderApp } from '../test/helpers'

const HOUR_MS = 60 * 60 * 1000
const dishes = { id: 10, name: 'Dishes', isActive: true }
const mia = { id: 2, username: 'Mia', role: 'owner' }
const alp = { id: 1, username: 'Alp', role: 'member' }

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
    'GET /api/completions': { body: { completions: logs } },
    ...extra,
  }
  const fetchMock = mockApi(routes)
  renderApp('/profile')
  return { routes, fetchMock, user: userEvent.setup() }
}

describe('profile page', () => {
  it('shows your name, and nothing that another page has: no role, no household, no points', async () => {
    setUp({ logs: [logOf(alp, dishes, 1)] })

    expect(await screen.findByRole('heading', { level: 1, name: 'Alp' })).toBeInTheDocument()
    expect(await screen.findByText('1 day in a row')).toBeInTheDocument()
    expect(within(screen.getByRole('main')).queryByText(/pts|points/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Member|Flat 4B/)).not.toBeInTheDocument()
    // The logs are on Stats.
    const links = within(screen.getByRole('main')).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/', '/profile/settings'])
  })

  it('shows your letter in the color you picked', async () => {
    setUp({
      routes: { 'GET /api/auth/me': { body: { user: { ...alpInFlat, color: 'purple' } } } },
    })

    await screen.findByRole('heading', { level: 1, name: 'Alp' })
    expect(screen.getByText('A')).toHaveClass('bg-person-purple')
  })

  it('counts a streak of today and yesterday', async () => {
    setUp({ logs: [logOf(alp, dishes, 0), logOf(alp, dishes, 24), logOf(mia, dishes, 48)] })

    expect(await screen.findByText('2 days in a row')).toBeInTheDocument()
  })

  it('names the longest streak only when it is longer than this one', async () => {
    const days = [0, 1, 4, 5, 6]
    setUp({ logs: days.map((day) => logOf(alp, dishes, day * 24)) })

    expect(await screen.findByText('2 days in a row')).toBeInTheDocument()
    expect(screen.getByText('Longest: 3 days')).toBeInTheDocument()
  })

  it('does not say the same number twice when this streak is the longest', async () => {
    setUp({ logs: [logOf(alp, dishes, 0), logOf(alp, dishes, 24)] })

    expect(await screen.findByText('2 days in a row')).toBeInTheDocument()
    expect(screen.queryByText(/Longest/)).not.toBeInTheDocument()
  })

  it('says how to start a streak when you have no logs yet', async () => {
    setUp({ logs: [logOf(mia, dishes, 1)] })

    expect(await screen.findByText(/No streak yet/)).toBeInTheDocument()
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

    await screen.findByRole('heading', { level: 1, name: 'Alp' })
    expect(screen.queryByRole('textbox', { name: 'Your name' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete account' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Account settings' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Account settings' })).toHaveFocus()
    expect(document.title).toBe('Account settings - ChoreLog')
    expect(screen.getByRole('textbox', { name: 'Your name' })).toHaveValue('Alp')
  })
})

describe('the prizes for days in a row', () => {
  // A log of Alp at noon on each of these days, counted back on the calendar from
  // today: a day with a clock change has 23 or 25 hours.
  function logsOn(daysAgo) {
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' })
    return daysAgo.map((day) => {
      const noon = new Date(`${today}T12:00:00Z`)
      noon.setUTCDate(noon.getUTCDate() - day)
      return { ...logOf(alp, dishes, 0), completedAt: noon.toISOString() }
    })
  }

  function range(from, to) {
    return Array.from({ length: to - from + 1 }, (_, index) => from + index)
  }

  function prizes() {
    return within(screen.getByRole('list', { name: 'Prizes' }))
      .getAllByRole('listitem')
      .map((item) => item.querySelector('.sr-only').textContent)
  }

  it('are won at 5 and 10 days, with the days to go to the next one', async () => {
    setUp({ logs: logsOn(range(0, 11)) })

    expect(await screen.findByText('12 days in a row')).toBeInTheDocument()
    expect(prizes()).toEqual([
      '5 days in a row: won',
      '10 days in a row: won',
      '20 days in a row: not yet',
      '50 days in a row: not yet',
      '100 days in a row: not yet',
      '365 days in a row: not yet',
    ])
    expect(screen.getByText('2 of 6')).toBeInTheDocument()
    expect(screen.getByText('Next: 20 days')).toBeInTheDocument()
    expect(screen.getByText('8 to go')).toBeInTheDocument()
  })

  it('stay after the streak breaks, and the way to the next one starts again', async () => {
    // 2 days now, and 10 in a row a month ago.
    setUp({ logs: logsOn([0, 1, ...range(30, 39)]) })

    expect(await screen.findByText('2 days in a row')).toBeInTheDocument()
    expect(prizes().slice(0, 3)).toEqual([
      '5 days in a row: won',
      '10 days in a row: won',
      '20 days in a row: not yet',
    ])
    expect(screen.getByText('18 to go')).toBeInTheDocument()
  })

  it('are none for a new person, and the logs of others do not count', async () => {
    setUp({ logs: range(0, 9).map((day) => logOf(mia, dishes, day * 24)) })

    expect(await screen.findByText(/No streak yet/)).toBeInTheDocument()
    expect(screen.getByText('0 of 6')).toBeInTheDocument()
    expect(screen.getByText('Next: 5 days')).toBeInTheDocument()
    expect(screen.getByText('5 to go')).toBeInTheDocument()
  })

  it('can all be won', async () => {
    setUp({ logs: logsOn(range(0, 364)) })

    expect(await screen.findByText('6 of 6')).toBeInTheDocument()
    expect(screen.getByText('You have every prize.')).toBeInTheDocument()
    expect(screen.queryByText(/to go/)).not.toBeInTheDocument()
  })
})
