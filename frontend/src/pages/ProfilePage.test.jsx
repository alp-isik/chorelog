// The profile page: your name, your streak, the link to your logs, and the gear
// to the account settings. Through the whole app with a fake API. The account
// settings are in AccountSettingsPage.test.jsx.

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { saveToken } from '../api'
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

describe('profile page', () => {
  it('shows your name and your role, and no points: those are on Household', async () => {
    setUp({ logs: [logOf(alp, dishes, 1)] })

    expect(await screen.findByRole('heading', { level: 1, name: 'Alp' })).toBeInTheDocument()
    expect(screen.getByText('Member in Flat 4B')).toBeInTheDocument()
    expect(await screen.findByText('1 day in a row')).toBeInTheDocument()
    expect(screen.queryByText(/pts|points/i)).not.toBeInTheDocument()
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

  it('counts a streak of today and yesterday', async () => {
    setUp({ logs: [logOf(alp, dishes, 0), logOf(alp, dishes, 24), logOf(mia, dishes, 48)] })

    expect(await screen.findByText('2 days in a row')).toBeInTheDocument()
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
