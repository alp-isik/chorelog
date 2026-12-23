// The login flow and the route guards, through the whole app with a fake API.

import { act, cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getToken, saveToken } from './api/request'
import {
  alp,
  alpInFlat,
  blockSiteData,
  findMessage,
  mockApi,
  renderApp,
  sentBodies,
} from './test/helpers'

describe('login and guards', () => {
  it('opens on "Make an account" on a phone where nobody logged in before', async () => {
    // The theme can be picked without a login.
    localStorage.setItem('chorelog.theme', 'dark')
    mockApi({})
    renderApp('/')

    expect(await screen.findByRole('heading', { name: 'Make an account' })).toBeInTheDocument()
    // One "Log in", before the form: it shows without a scroll.
    const logIn = screen.getByRole('link', { name: 'Log in' })
    const isBefore = logIn.compareDocumentPosition(screen.getByLabelText('Your name'))
    expect(isBefore).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    await userEvent.setup().click(logIn)
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })

  it('opens on the login page on the next visit after a log out', async () => {
    saveToken('tok')
    mockApi({ 'GET /api/auth/me': { body: { user: alp } } })
    renderApp('/')
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Log out' }))
    cleanup()

    renderApp('/')

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })

  it('opens on the login page on a phone that was used before the app remembered that', async () => {
    localStorage.setItem('chorelog.usual', '{"1":[10]}')
    mockApi({})
    renderApp('/')

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })

  it('opens on the login page when the browser blocks site data, so nobody can tell', async () => {
    blockSiteData()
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

    expect(await findMessage('alert', 'Wrong email or password.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.queryByText(/You were logged out/)).not.toBeInTheDocument()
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

    expect(await findMessage('alert', 'That email is already registered.')).toBeInTheDocument()
    const field = screen.getByLabelText('Email')
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription('That email is already registered.')
    await waitFor(() => expect(field).toHaveFocus())
  })

  it('refuses a name of only spaces on register, and marks the name field', async () => {
    const fetchMock = mockApi({})
    renderApp('/register')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Your name'), '   ')
    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.type(screen.getByLabelText('Password (at least 8 characters)'), 'test1234')
    await user.click(screen.getByRole('button', { name: 'Make an account' }))

    expect(await findMessage('alert', 'Your name needs at least one letter.')).toBeInTheDocument()
    expect(screen.getByLabelText('Your name')).toHaveAttribute('aria-invalid', 'true')
    expect(sentBodies(fetchMock, 'POST', '/api/auth/register')).toHaveLength(0)
  })

  it('keeps the name and the email, never the password, over a step to login and back', async () => {
    mockApi({})
    renderApp('/register')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Your name'), 'Alp')
    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.type(screen.getByLabelText('Password (at least 8 characters)'), 'test1234')
    await user.click(screen.getByRole('link', { name: 'Log in' }))
    expect(screen.getByLabelText('Email')).toHaveValue('')
    await user.click(screen.getByRole('link', { name: 'Make an account' }))

    expect(screen.getByLabelText('Your name')).toHaveValue('Alp')
    expect(screen.getByLabelText('Email')).toHaveValue('alp@test.com')
    expect(screen.getByLabelText('Password (at least 8 characters)')).toHaveValue('')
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
    expect(screen.getByText('You were logged out. Log in again.')).toBeInTheDocument()
    expect(getToken()).toBeNull()
  })

  it('goes to the login page with the reason when another tab logs out', async () => {
    saveToken('tok')
    mockApi({ 'GET /api/auth/me': { body: { user: alpInFlat } } })
    renderApp('/')
    await screen.findByRole('heading', { level: 1, name: 'Chores' })

    // What the other tab does, and how the browser tells this one.
    localStorage.clear()
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: null })))

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByText('You were logged out. Log in again.')).toBeInTheDocument()
  })

  it('goes to the login page when the login ended, on the next thing the person does', async () => {
    saveToken('tok')
    const routes = { 'GET /api/auth/me': { body: { user: alpInFlat } } }
    mockApi(routes)
    renderApp('/')
    await screen.findByRole('heading', { level: 1, name: 'Chores' })

    const ended = { status: 401, body: { error: 'Invalid or expired token.' } }
    routes['GET /api/tasks'] = ended
    routes['GET /api/completions/page'] = ended
    await userEvent.setup().click(screen.getByRole('link', { name: 'Stats' }))

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByText('You were logged out. Log in again.')).toBeInTheDocument()
  })

  it('keeps the token when the API is down, and tries again on a click', async () => {
    saveToken('tok')
    const routes = {}
    mockApi(routes)
    renderApp('/')

    expect(await screen.findByText("Can't reach ChoreLog right now.")).toBeInTheDocument()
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
    // They did it themselves: no reason to give.
    expect(screen.queryByText(/You were logged out/)).not.toBeInTheDocument()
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

  it('ignores a slow answer about the user that comes after a log out', async () => {
    saveToken('tok')
    const routes = { 'GET /api/auth/me': { body: { user: alp } } }
    mockApi(routes)
    renderApp('/start')
    const user = userEvent.setup()
    await screen.findByRole('heading', { name: 'Your household' })

    let answerMe
    routes['GET /api/auth/me'] = () =>
      new Promise((resolve) => {
        answerMe = resolve
      })
    document.dispatchEvent(new Event('visibilitychange'))
    await user.click(screen.getByRole('button', { name: 'Log out' }))
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()

    // Let the late answer arrive, and React draw what it changed, before the check.
    await act(async () => {
      answerMe({ body: { user: alp } })
    })

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(getToken()).toBeNull()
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
