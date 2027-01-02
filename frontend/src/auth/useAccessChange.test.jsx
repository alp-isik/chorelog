// A person who lost their place in the household or the admin role, or got a new role, reads it
// where they land.
// Through the whole app with a fake API.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { alp, alpInFlat, findMessage, mockApi, renderApp } from '../test/helpers'
import { markLogin } from './loginMark'

const LAST_ACCESS = 'chorelog.lastAccess'
const admin = { ...alpInFlat, role: 'admin' }
const refused = (error) => ({ status: 403, body: { error } })

const dishes = {
  id: 10,
  name: 'Dishes',
  basePoints: 2,
  priority: 'medium',
  hasOptions: false,
  requiresNote: false,
  category: null,
  options: [],
}

function setUp(user, extra = {}, path = '/') {
  markLogin()
  const routes = {
    'GET /api/auth/me': { body: { user } },
    'GET /api/chores': { body: { chores: [dishes] } },
    'GET /api/categories': { body: { categories: [] } },
    ...extra,
  }
  mockApi(routes)
  renderApp(path)
  return { routes, user: userEvent.setup() }
}

// The household that the phone remembers for a person.
function lastHousehold(userId) {
  return JSON.parse(localStorage.getItem(LAST_ACCESS))[userId]?.household.name
}

describe('someone who was removed', () => {
  it('reads it on the start page, and that the log was not saved', async () => {
    const { routes, user } = setUp(alpInFlat, {
      'POST /api/chores/10/logs': refused('Create or join a household first.'),
    })
    const check = await screen.findByRole('button', { name: 'Log Dishes' })
    routes['GET /api/auth/me'] = { body: { user: alp } }

    await user.click(check)

    const words = 'You are not in Flat 4B any more, so that was not saved.'
    expect(await screen.findByText(words)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleDescription(words)
  })

  it('reads it when the app opens a day later', async () => {
    localStorage.setItem(
      LAST_ACCESS,
      JSON.stringify({ 1: { role: 'member', household: alpInFlat.household } }),
    )
    setUp(alp)

    expect(await screen.findByText('You are not in Flat 4B any more.')).toBeInTheDocument()
  })

  it('does not read it when another tab logged in as someone else', async () => {
    const { routes } = setUp(alpInFlat)
    await screen.findByRole('button', { name: 'Log Dishes' })
    const home = { id: 4, name: 'Home', timeZone: 'Europe/Oslo' }
    routes['GET /api/auth/me'] = {
      body: { user: { ...alpInFlat, id: 2, username: 'Mia', householdId: 4, household: home } },
    }

    markLogin()
    document.dispatchEvent(new Event('visibilitychange'))

    await waitFor(() => expect(lastHousehold(2)).toBe('Home'))
    expect(screen.queryByText(/any more/)).not.toBeInTheDocument()
  })

  it('does not read it again on the next visit, or without a household before', async () => {
    localStorage.setItem(LAST_ACCESS, JSON.stringify({ 1: { role: null, household: null } }))
    setUp(alp)

    await screen.findByRole('heading', { name: 'Your household' })
    expect(screen.queryByText(/any more/)).not.toBeInTheDocument()
  })
})

describe('someone who is not an admin any more', () => {
  it('reads it at the top when an edit is refused, and closes it', async () => {
    const { routes, user } = setUp(admin, {
      'PATCH /api/chores/10': refused('Only an admin can do this.'),
    })
    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
    await user.click(await screen.findByRole('button', { name: 'Edit Dishes' }))
    const sheet = screen.getByRole('dialog')
    await user.type(within(sheet).getByLabelText('Name'), ' and pans')
    routes['GET /api/auth/me'] = { body: { user: alpInFlat } }
    await user.click(within(sheet).getByRole('button', { name: 'Save' }))

    const words = 'You are not an admin any more, so that was not saved.'
    expect(await findMessage('alert', words)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Stop editing' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Close the message' }))
    await waitFor(() => expect(screen.queryByText(words)).not.toBeInTheDocument())
  })

  it('reads it when the app opens again', async () => {
    localStorage.setItem(
      LAST_ACCESS,
      JSON.stringify({ 1: { role: 'admin', household: alpInFlat.household } }),
    )
    setUp(alpInFlat)

    expect(await findMessage('alert', 'You are not an admin any more.')).toBeInTheDocument()
  })
})

describe('someone with a new role', () => {
  function rememberRole(role) {
    localStorage.setItem(
      LAST_ACCESS,
      JSON.stringify({ 1: { role, household: alpInFlat.household } }),
    )
  }

  it.each([
    ['member', 'admin', 'You are an admin now.'],
    ['member', 'owner', 'You are the owner now.'],
    ['admin', 'owner', 'You are the owner now.'],
  ])('from %s to %s reads it when the app opens a day later', async (before, role, words) => {
    rememberRole(before)
    setUp({ ...alpInFlat, role })

    expect(await findMessage('status', words)).toBeInTheDocument()
  })

  it.each([
    ['owner', 'admin'],
    ['admin', 'admin'],
  ])('from %s to %s reads nothing', async (before, role) => {
    rememberRole(before)
    setUp({ ...alpInFlat, role })

    await screen.findByRole('button', { name: 'Log Dishes' })
    expect(screen.queryByText(/^You are/)).not.toBeInTheDocument()
  })
})

describe('someone who joins a household', () => {
  const joinFlat = async (routes, user) => {
    routes['POST /api/household/join'] = () => {
      routes['GET /api/auth/me'] = { body: { user: alpInFlat } }
      return { body: {} }
    }
    await user.type(await screen.findByLabelText('Invite code'), 'ABCD2345')
    await user.click(screen.getByRole('button', { name: 'Join household' }))
  }

  it('reads only that, also when they were an admin there before', async () => {
    localStorage.setItem(
      LAST_ACCESS,
      JSON.stringify({ 1: { role: 'admin', household: alpInFlat.household } }),
    )
    const { routes, user } = setUp(alp)
    expect(await screen.findByText('You are not in Flat 4B any more.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Join with a code' }))
    await joinFlat(routes, user)

    expect(await findMessage('status', 'You joined Flat 4B.')).toBeInTheDocument()
    expect(screen.queryByText(/any more/)).not.toBeInTheDocument()
  })

  it('does not read about a new role in the household before', async () => {
    const home = { id: 4, name: 'Home', timeZone: 'Europe/Oslo' }
    localStorage.setItem(LAST_ACCESS, JSON.stringify({ 1: { role: 'member', household: home } }))
    const invite = { body: { household: { name: 'Beach House', isMine: false } } }
    // The page of an invite has no line at the top, so the new role waits.
    const { routes, user } = setUp(
      { ...admin, householdId: 4, household: home },
      { 'GET /api/household/invite/QRTW2345': invite },
      '/start?code=QRTW2345',
    )
    await screen.findByText(/^You are in Home now/)
    routes['GET /api/auth/me'] = { body: { user: alp } }
    document.dispatchEvent(new Event('visibilitychange'))

    await user.clear(await screen.findByLabelText('Invite code'))
    await joinFlat(routes, user)

    expect(await findMessage('status', 'You joined Flat 4B.')).toBeInTheDocument()
    expect(screen.queryByText('You are an admin now.')).not.toBeInTheDocument()
  })
})
