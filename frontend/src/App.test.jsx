// The login flow and the route guards, through the whole app with a fake API.

import { act, cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getLogin, markLogin } from './auth/loginMark'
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
    // One "Log in", under the form, as the lines of the login page.
    const logIn = screen.getByRole('link', { name: 'Log in' })
    const button = screen.getByRole('button', { name: 'Make an account' })
    expect(button.compareDocumentPosition(logIn)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    await userEvent.setup().click(logIn)
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })

  it('opens on the login page on the next visit after a log out', async () => {
    markLogin()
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

  it('logs in and shows the home page', async () => {
    mockApi({
      'POST /api/auth/login': { body: { user: { id: 1, username: 'Alp' } } },
      'GET /api/auth/me': { body: { user: alp } },
    })
    renderApp('/login')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.type(screen.getByLabelText('Password'), 'test1234')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('heading', { name: 'Your household' })).toBeInTheDocument()
    expect(getLogin()).not.toBeNull()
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
    expect(getLogin()).toBeNull()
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

    // The way on takes the email along.
    await user.click(screen.getByRole('link', { name: 'Log in instead' }))
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveValue('alp@test.com')
  })

  it('refuses a name of only spaces on register, and marks the name field', async () => {
    const fetchMock = mockApi({})
    renderApp('/register')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Your name'), '   ')
    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.type(screen.getByLabelText('Password (at least 8 characters)'), 'test1234')
    await user.click(screen.getByRole('button', { name: 'Make an account' }))

    expect(await findMessage('alert', 'Type your name.')).toBeInTheDocument()
    expect(screen.getByLabelText('Your name')).toHaveAttribute('aria-invalid', 'true')
    expect(sentBodies(fetchMock, 'POST', '/api/auth/register')).toHaveLength(0)
  })

  it('keeps the name and the email, never the password, over a step to login and back, and to a new password', async () => {
    mockApi({})
    renderApp('/register')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Your name'), 'Alp')
    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.type(screen.getByLabelText('Password (at least 8 characters)'), 'test1234')
    await user.click(screen.getByRole('link', { name: 'Log in' }))
    expect(screen.getByLabelText('Email')).toHaveValue('alp@test.com')
    expect(screen.getByLabelText('Password')).toHaveValue('')
    await user.click(screen.getByRole('link', { name: 'Forgot your password?' }))
    await user.type(screen.getByLabelText('Email'), 'x')
    await user.click(screen.getByRole('link', { name: 'Back to Log in' }))
    expect(screen.getByLabelText('Email')).toHaveValue('alp@test.comx')
    await user.type(screen.getByLabelText('Email'), '{Backspace}')
    await user.click(screen.getByRole('link', { name: 'Make an account' }))

    expect(screen.getByLabelText('Your name')).toHaveValue('Alp')
    expect(screen.getByLabelText('Email')).toHaveValue('alp@test.com')
    expect(screen.getByLabelText('Password (at least 8 characters)')).toHaveValue('')
  })

  it('sends a logged-in user away from the login page', async () => {
    markLogin()
    mockApi({ 'GET /api/auth/me': { body: { user: alpInFlat } } })
    renderApp('/login')

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })

  it('drops a login that ended and shows the login page', async () => {
    markLogin()
    mockApi({ 'GET /api/auth/me': { status: 401, body: { error: 'Invalid or expired token.' } } })
    renderApp('/')

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByText('You were logged out. Log in again.')).toBeInTheDocument()
    expect(getLogin()).toBeNull()
  })

  it('goes to the login page with the reason when another tab logs out', async () => {
    markLogin()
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
    markLogin()
    const routes = { 'GET /api/auth/me': { body: { user: alpInFlat } } }
    mockApi(routes)
    renderApp('/')
    await screen.findByRole('heading', { level: 1, name: 'Chores' })

    const ended = { status: 401, body: { error: 'Invalid or expired token.' } }
    routes['GET /api/tasks'] = ended
    routes['GET /api/completions/page'] = ended
    await userEvent.setup().click(screen.getByRole('link', { name: 'History' }))

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByText('You were logged out. Log in again.')).toBeInTheDocument()
  })

  it('stays logged in when the API is down, and tries again on a click', async () => {
    markLogin()
    const routes = {}
    mockApi(routes)
    renderApp('/')

    expect(await screen.findByText("Can't reach ChoreLog right now.")).toBeInTheDocument()
    expect(getLogin()).not.toBeNull()

    routes['GET /api/auth/me'] = { body: { user: alp } }
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { name: 'Your household' })).toBeInTheDocument()
  })

  it('logs out', async () => {
    markLogin()
    mockApi({ 'GET /api/auth/me': { body: { user: alp } } })
    renderApp('/')

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    // They did it themselves: no reason to give.
    expect(screen.queryByText(/You were logged out/)).not.toBeInTheDocument()
    expect(getLogin()).toBeNull()
  })

  it('logs in and stays logged in when the browser blocks site data', async () => {
    blockSiteData()
    mockApi({
      'POST /api/auth/login': { body: { user: { id: 1, username: 'Alp' } } },
      'GET /api/auth/me': { body: { user: alp } },
    })
    renderApp('/login')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.type(screen.getByLabelText('Password'), 'test1234')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('heading', { name: 'Your household' })).toBeInTheDocument()
    expect(getLogin()).not.toBeNull()
  })

  it('says it when the browser did not keep the login cookie', async () => {
    mockApi({
      'POST /api/auth/login': { body: { user: { id: 1, username: 'Alp' } } },
      'GET /api/auth/me': { status: 401, body: { error: 'You are not logged in.' } },
    })
    renderApp('/login')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.type(screen.getByLabelText('Password'), 'test1234')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByText(/^Your browser did not keep the login\./)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })

  it('stays logged in, and says why, when the API does not get the log out', async () => {
    markLogin()
    mockApi({
      'GET /api/auth/me': { body: { user: alp } },
      'POST /api/auth/logout': () => {
        throw new TypeError('Failed to fetch')
      },
    })
    renderApp('/')

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Log out' }))

    expect(await findMessage('alert', "Can't reach ChoreLog.")).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Your household' })).toBeInTheDocument()
    expect(getLogin()).not.toBeNull()
  })

  it('ignores a slow answer about the user that comes after a log out', async () => {
    markLogin()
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
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()

    // Let the late answer arrive, and React draw what it changed, before the check.
    await act(async () => {
      answerMe({ body: { user: alp } })
    })

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(getLogin()).toBeNull()
  })

  it('stays on the login page when another tab logs out while the app still opens', async () => {
    markLogin()
    let answerMe
    mockApi({ 'GET /api/auth/me': () => new Promise((resolve) => (answerMe = resolve)) })
    renderApp('/')
    await screen.findByText('Loading…')

    localStorage.removeItem('chorelog.login')
    act(() => void window.dispatchEvent(new Event('storage')))
    expect(screen.getByText('You were logged out. Log in again.')).toBeInTheDocument()
    await act(async () => {
      answerMe({ body: { user: alpInFlat } })
    })

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })

  it('keeps a new login of another tab when the old one ends while the app still opens', async () => {
    markLogin()
    let answerMe
    const routes = {
      'GET /api/auth/me': () => new Promise((resolve) => (answerMe = resolve)),
    }
    mockApi(routes)
    renderApp('/')
    await screen.findByText('Loading…')

    markLogin()
    routes['GET /api/auth/me'] = { body: { user: alpInFlat } }
    answerMe({ status: 401, body: { error: 'Invalid or expired token.' } })

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
    expect(getLogin()).not.toBeNull()
  })

  it('takes over a login of another tab, and notices when that one ends', async () => {
    mockApi({ 'GET /api/auth/me': { body: { user: alpInFlat } } })
    renderApp('/login')
    await screen.findByRole('heading', { name: 'Log in' })

    markLogin()
    document.dispatchEvent(new Event('visibilitychange'))
    await screen.findByRole('heading', { level: 1, name: 'Chores' })
    localStorage.removeItem('chorelog.login')
    act(() => void window.dispatchEvent(new Event('storage')))

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByText('You were logged out. Log in again.')).toBeInTheDocument()
  })

  it('opens by itself when the API was down and the tab comes back into view', async () => {
    markLogin()
    const routes = {}
    mockApi(routes)
    renderApp('/')
    await screen.findByText("Can't reach ChoreLog right now.")

    routes['GET /api/auth/me'] = { body: { user: alpInFlat } }
    document.dispatchEvent(new Event('visibilitychange'))

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })

  it('opens Chores for an address with no page, and says so', async () => {
    markLogin()
    mockApi({ 'GET /api/auth/me': { body: { user: alpInFlat } } })
    renderApp('/no-such-page')

    expect(await findMessage('status', 'That page is not there.')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 1, name: 'Chores' })).toBeInTheDocument()
  })

  it('reads the user again when the tab comes back into view', async () => {
    markLogin()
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
