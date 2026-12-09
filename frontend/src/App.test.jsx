// The login flow, the household start page and the route guards, through
// the whole app with a fake API.

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getToken, saveToken } from './api'
import { alp, alpInFlat, blockSiteData, mockApi, renderApp, sentBodies } from './test/helpers'

describe('login and guards', () => {
  it('sends a visitor without a token to the login page', async () => {
    mockApi({})
    renderApp('/')

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })

  it('logs in, stores the token and shows the home page', async () => {
    mockApi({
      'POST /api/auth/login': { body: { token: 'tok', user: { id: 1, username: 'Alp' } } },
      'GET /api/auth/me': { body: { user: alp } },
    })
    renderApp('/login')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.type(screen.getByLabelText('Password'), 'test1234')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('heading', { name: 'Your household' })).toBeInTheDocument()
    expect(getToken()).toBe('tok')
  })

  it('shows a clear error for a wrong password and stays on login', async () => {
    mockApi({ 'POST /api/auth/login': { status: 401, body: { error: 'Invalid credentials.' } } })
    renderApp('/login')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.type(screen.getByLabelText('Password'), 'wrong')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password.')
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(getToken()).toBeNull()
  })

  it('shows the error from the API when register fails', async () => {
    mockApi({
      'POST /api/auth/register': {
        status: 409,
        body: { error: 'That email is already registered.' },
      },
    })
    renderApp('/register')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Your name'), 'Alp')
    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.type(screen.getByLabelText('Password (at least 8 characters)'), 'test1234')
    await user.click(screen.getByRole('button', { name: 'Make an account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('That email is already registered.')
  })

  it('sends a logged-in user away from the login page', async () => {
    saveToken('tok')
    mockApi({ 'GET /api/auth/me': { body: { user: alpInFlat } } })
    renderApp('/login')

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })

  it('drops an expired token and shows the login page', async () => {
    saveToken('old')
    mockApi({ 'GET /api/auth/me': { status: 401, body: { error: 'Invalid or expired token.' } } })
    renderApp('/')

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(getToken()).toBeNull()
  })

  it('keeps the token when the API is down, and tries again on a click', async () => {
    saveToken('tok')
    const routes = {}
    mockApi(routes)
    renderApp('/')

    expect(await screen.findByText("Can't reach ChoreSync right now.")).toBeInTheDocument()
    expect(getToken()).toBe('tok')

    routes['GET /api/auth/me'] = { body: { user: alp } }
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { name: 'Your household' })).toBeInTheDocument()
  })

  it('logs out', async () => {
    saveToken('tok')
    mockApi({ 'GET /api/auth/me': { body: { user: alp } } })
    renderApp('/')

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Log out' }))

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(getToken()).toBeNull()
  })

  it('logs in and stays logged in when the browser blocks site data', async () => {
    blockSiteData()
    const fetchMock = mockApi({
      'POST /api/auth/login': { body: { token: 'tok', user: { id: 1, username: 'Alp' } } },
      'GET /api/auth/me': { body: { user: alp } },
    })
    renderApp('/login')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.type(screen.getByLabelText('Password'), 'test1234')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('heading', { name: 'Your household' })).toBeInTheDocument()
    const meCall = fetchMock.mock.calls.find(([url]) => url === '/api/auth/me')
    expect(meCall[1].headers.Authorization).toBe('Bearer tok')
  })

  it('reads the user again when the tab comes back into view', async () => {
    saveToken('tok')
    const routes = { 'GET /api/auth/me': { body: { user: alp } } }
    mockApi(routes)
    renderApp('/')
    await screen.findByRole('heading', { name: 'Your household' })

    // Alp joined on another device while this tab was in the background.
    routes['GET /api/auth/me'] = { body: { user: alpInFlat } }
    document.dispatchEvent(new Event('visibilitychange'))

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })
})

describe('household start page', () => {
  it('sends a user without a household from home to the start page', async () => {
    saveToken('tok')
    mockApi({ 'GET /api/auth/me': { body: { user: alp } } })
    renderApp('/')

    expect(await screen.findByRole('heading', { name: 'Your household' })).toBeInTheDocument()
  })

  it('sends a user in a household away from the start page', async () => {
    saveToken('tok')
    mockApi({ 'GET /api/auth/me': { body: { user: alpInFlat } } })
    renderApp('/start')

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })

  it('joins with a code in capitals and opens the household', async () => {
    saveToken('tok')
    const routes = { 'GET /api/auth/me': { body: { user: alp } } }
    routes['POST /api/group/join'] = () => {
      routes['GET /api/auth/me'] = { body: { user: alpInFlat } }
      return { body: { message: 'You have joined Flat 4B.', group: alpInFlat.group } }
    }
    const fetchMock = mockApi(routes)
    renderApp('/start')
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Invite code'), 'abcd2345')
    await user.click(screen.getByRole('button', { name: 'Join household' }))

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/group/join')).toEqual([{ inviteCode: 'ABCD2345' }])
  })

  it('shows the error for a wrong code and stays on the page', async () => {
    saveToken('tok')
    mockApi({
      'GET /api/auth/me': { body: { user: alp } },
      'POST /api/group/join': {
        status: 404,
        body: { error: 'No household has this invite code.' },
      },
    })
    renderApp('/start')
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Invite code'), 'ZZZZ9999')
    await user.click(screen.getByRole('button', { name: 'Join household' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No household has this invite code.')
    expect(screen.getByRole('heading', { name: 'Your household' })).toBeInTheDocument()
  })

  it('refuses a blank household name without calling the API', async () => {
    saveToken('tok')
    const fetchMock = mockApi({ 'GET /api/auth/me': { body: { user: alp } } })
    renderApp('/start')
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Household name'), '   ')
    await user.click(screen.getByRole('button', { name: 'Start household' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Give the household a name.')
    expect(sentBodies(fetchMock, 'POST', '/api/group')).toEqual([])
  })

  it('starts a household, shows the invite code, then opens the household', async () => {
    saveToken('tok')
    const routes = { 'GET /api/auth/me': { body: { user: alp } } }
    routes['POST /api/group'] = () => {
      routes['GET /api/auth/me'] = { body: { user: { ...alpInFlat, role: 'owner' } } }
      return { status: 201, body: { group: { ...alpInFlat.group, inviteCode: 'K7MQ4XP2' } } }
    }
    const fetchMock = mockApi(routes)
    renderApp('/start')
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Household name'), '  Flat 4B ')
    await user.click(screen.getByRole('button', { name: 'Start household' }))

    expect(await screen.findByRole('heading', { name: 'Flat 4B is ready' })).toBeInTheDocument()
    expect(screen.getByText('K7MQ4XP2')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/group')).toEqual([
      {
        name: 'Flat 4B',
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        starterChores: true,
      },
    ])

    await user.click(screen.getByRole('button', { name: 'Go to my household' }))

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })

  it('starts a household with no chores when the tick box is cleared', async () => {
    saveToken('tok')
    const fetchMock = mockApi({
      'GET /api/auth/me': { body: { user: alp } },
      'POST /api/group': {
        status: 201,
        body: { group: { ...alpInFlat.group, inviteCode: 'K7MQ4XP2' } },
      },
    })
    renderApp('/start')
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Household name'), 'Flat 4B')
    await user.click(screen.getByRole('checkbox', { name: 'Start with common chores' }))
    await user.click(screen.getByRole('button', { name: 'Start household' }))

    expect(await screen.findByRole('heading', { name: 'Flat 4B is ready' })).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/group')[0].starterChores).toBe(false)
  })
})
