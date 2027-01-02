// A forgotten password, through the whole app with a fake API: the page that asks for a link, and
// the page of the link.

import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getLogin, markLogin } from '../auth/loginMark'
import { alp, alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

const OLD = { status: 410, body: { error: 'This link was used already, or it is too old.' } }
const OLD_TITLE = 'This link does not work any more'
const NEW_TITLE = 'Pick a new password'
const good = { 'POST /api/auth/reset-link': { status: 204, body: null } }

const heading = (name) => screen.findByRole('heading', { level: 1, name })

function open(path, routes) {
  const fetchMock = mockApi(routes ?? {})
  renderApp(path)
  return { fetchMock, user: userEvent.setup() }
}

async function typeTwice(user, password, again = password) {
  await user.type(await screen.findByLabelText(/^New password \(/), password)
  await user.type(screen.getByLabelText('New password again'), again)
  await user.click(screen.getByRole('button', { name: 'Save password' }))
}

describe('asking for a link', () => {
  it('takes the email along from the login page, and says the same for every email', async () => {
    const { fetchMock, user } = open('/login?code=ABCD2345', {
      'GET /api/household/invite/ABCD2345': { body: { household: { name: 'Flat 4B' } } },
      'POST /api/auth/forgot-password': { status: 202, body: { message: 'x' } },
    })
    await user.type(await screen.findByLabelText('Email'), 'alp@test.com')
    await user.click(screen.getByRole('link', { name: 'Forgot your password?' }))
    expect(await heading('Forgot your password?')).toHaveFocus()
    expect(screen.getByLabelText('Email')).toHaveValue('alp@test.com')
    // The way back keeps the invite.
    expect(screen.getByRole('link', { name: 'Back to Log in' })).toHaveAttribute(
      'href',
      '/login?code=ABCD2345',
    )

    await user.click(screen.getByRole('button', { name: 'Send me a link' }))

    expect(await heading('Look in your mail')).toHaveFocus()
    expect(screen.getByText(/^If/)).toHaveTextContent('If alp@test.com has an account, a mail')
    expect(sentBodies(fetchMock, 'POST', '/api/auth/forgot-password')).toEqual([
      { email: 'alp@test.com' },
    ])

    await user.click(screen.getByRole('button', { name: 'Send a new mail' }))
    expect(await findMessage('status', 'Done. Only the newest link works.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/auth/forgot-password')).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Use another email' }))
    expect(await heading('Forgot your password?')).toHaveFocus()
    expect(screen.getByLabelText('Email')).toHaveValue('alp@test.com')
  })

  it('shows what is wrong: no email at its field, and a refusal of the API', async () => {
    const tooMany = 'You asked for too many links. Wait an hour and try again.'
    const { fetchMock, user } = open('/forgot-password', {
      'POST /api/auth/forgot-password': { status: 429, body: { error: tooMany } },
    })
    await user.click(await screen.findByRole('button', { name: 'Send me a link' }))
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Type your email.')
    expect(fetchMock).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.click(screen.getByRole('button', { name: 'Send me a link' }))

    await findMessage('alert', tooMany)
    expect(await heading('Forgot your password?')).toBeInTheDocument()
  })

  it('is there in the settings too, for a person who is logged in', async () => {
    markLogin()
    const { user } = open('/people/settings', { 'GET /api/auth/me': { body: { user: alpInFlat } } })
    await user.click(await screen.findByRole('button', { name: 'Change password' }))
    await user.click(screen.getByRole('link', { name: 'Forgot it?' }))

    expect(await screen.findByLabelText('Email')).toHaveValue('alp@test.com')
    await user.click(screen.getByRole('link', { name: 'Back to Settings' }))
    expect(await heading('Settings')).toBeInTheDocument()
  })
})

describe('the link', () => {
  it('saves the new password and opens the app, logged in', async () => {
    const { fetchMock, user } = open('/new-password#abc-_1', {
      ...good,
      'POST /api/auth/reset-password': { body: { user: { id: 1 } } },
      'GET /api/auth/me': { body: { user: alpInFlat } },
    })
    await heading(NEW_TITLE)
    await typeTwice(user, 'new-pass-123')

    expect(await heading('Chores')).toBeInTheDocument()
    expect(getLogin()).not.toBeNull()
    expect(sentBodies(fetchMock, 'POST', '/api/auth/reset-link')).toEqual([{ token: 'abc-_1' }])
    expect(sentBodies(fetchMock, 'POST', '/api/auth/reset-password')).toEqual([
      { token: 'abc-_1', newPassword: 'new-pass-123' },
    ])
  })

  it('takes the place of another login on this phone', async () => {
    markLogin()
    let me = alpInFlat
    const { user } = open('/new-password#abc', {
      ...good,
      'POST /api/auth/reset-password': () => {
        me = { ...alp, id: 2, username: 'Nora' }
        return { body: { user: { id: 2 } } }
      },
      'GET /api/auth/me': () => ({ body: { user: me } }),
    })
    await typeTwice(user, 'new-pass-123')

    expect(await heading('Your household')).toBeInTheDocument()
    // Nobody took Nora out of the household of the login before.
    expect(screen.queryByText(/You are not in/)).not.toBeInTheDocument()
  })

  it('checks the two passwords before it sends them', async () => {
    const { fetchMock, user } = open('/new-password#abc', good)
    await typeTwice(user, 'short')
    expect(screen.getByLabelText(/^New password \(/)).toHaveAccessibleDescription(
      'The new password needs at least 8 characters.',
    )
    await typeTwice(user, '-and-longer', '-not-the-same')
    expect(screen.getByLabelText('New password again')).toHaveAccessibleDescription(
      "The new passwords don't match.",
    )
    expect(sentBodies(fetchMock, 'POST', '/api/auth/reset-password')).toEqual([])
  })

  it('that is old says so before a password is typed, and gives the way to a new one', async () => {
    const { user } = open('/new-password#old', { 'POST /api/auth/reset-link': OLD })

    expect(await heading(OLD_TITLE)).toBeInTheDocument()
    expect(screen.queryByLabelText('New password again')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
    await user.click(screen.getByRole('link', { name: 'Send me a new link' }))
    expect(await heading('Forgot your password?')).toBeInTheDocument()
  })

  it('that gets old while the person types says so at the save', async () => {
    const { user } = open('/new-password#abc', { ...good, 'POST /api/auth/reset-password': OLD })
    await typeTwice(user, 'new-pass-123')

    expect(await heading(OLD_TITLE)).toBeInTheDocument()
  })

  it('stays old when the first check of it fails later', async () => {
    let answerCheck
    const { user } = open('/new-password#abc', {
      'POST /api/auth/reset-link': () => new Promise((resolve) => (answerCheck = resolve)),
      'POST /api/auth/reset-password': OLD,
    })
    await typeTwice(user, 'new-pass-123')
    await heading(OLD_TITLE)

    await act(async () => answerCheck({ status: 503, body: { error: 'The database is down.' } }))

    expect(screen.getByRole('heading', { level: 1, name: OLD_TITLE })).toBeInTheDocument()
  })

  it('with no token is an old link, without a call', async () => {
    const { fetchMock } = open('/new-password')

    expect(await heading(OLD_TITLE)).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('keeps what is typed when the API does not answer', async () => {
    const down = () => {
      throw new TypeError('Failed to fetch')
    }
    const { user } = open('/new-password#abc', {
      'POST /api/auth/reset-link': down,
      'POST /api/auth/reset-password': down,
    })
    await typeTwice(user, 'new-pass-123')

    await findMessage('alert', "Can't reach ChoreLog. Check your connection.")
    await waitFor(() =>
      expect(screen.getByLabelText('New password again')).toHaveValue('new-pass-123'),
    )
  })
})
