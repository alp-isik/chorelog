// "Try it without an account": the button on the first page, the note over the pages of a trial,
// what a trial leaves out, and its end. Through the whole app with a fake API.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getLogin, markLogin } from '../api/request'
import { alp, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'
import { trialEndText } from './trialEnd'

const TRY = 'Try it without an account'
const OVER = /^Your trial is over\./

const nora = {
  ...alp,
  id: 7,
  username: 'Nora',
  role: 'owner',
  color: 'blue',
  groupId: 9,
  group: {
    id: 9,
    name: 'The Treehouse',
    timeZone: 'Europe/Oslo',
    trialEndsAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  },
}
const household = {
  ...nora.group,
  inviteCode: null,
  members: [nora, { id: 8, username: 'Elias', role: 'member', color: 'green' }],
}
const ended = { status: 401, body: { error: 'Invalid or expired token.' } }

function setUp(path, routes = {}) {
  const allRoutes = {
    'POST /api/auth/trial': { status: 201, body: { user: { id: 7 } } },
    'GET /api/auth/me': { body: { user: nora } },
    'GET /api/group': { body: { group: household } },
    ...routes,
  }
  const fetchMock = mockApi(allRoutes)
  renderApp(path)
  return { routes: allRoutes, fetchMock, user: userEvent.setup() }
}

function openTrial(path, routes) {
  markLogin({ isTrial: true })
  return setUp(path, routes)
}

describe('the button', () => {
  it('opens a trial from the first page, in the time zone of the phone', async () => {
    const { fetchMock, user } = setUp('/')
    await user.click(await screen.findByRole('button', { name: TRY }))

    const note = await screen.findByRole('complementary', { name: 'Trial' })
    expect(note).toHaveTextContent(/The people are invented, and all of it is deleted tomorrow at/)
    expect(screen.getByRole('heading', { level: 1, name: 'Chores' })).toBeInTheDocument()
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
    expect(sentBodies(fetchMock, 'POST', '/api/auth/trial')).toEqual([{ timeZone }])
  })

  it('sends one request for two taps, and shows an error under it', async () => {
    let answer
    const { fetchMock, user } = setUp('/login', {
      'POST /api/auth/trial': () => new Promise((resolve) => (answer = resolve)),
    })
    await user.click(await screen.findByRole('button', { name: TRY }))
    await user.click(screen.getByRole('button', { name: 'Opening a household…' }))
    expect(sentBodies(fetchMock, 'POST', '/api/auth/trial')).toHaveLength(1)

    answer({ status: 503, body: { error: 'Too many people try ChoreLog now. Try again later.' } })

    expect(await findMessage('alert', 'Too many people try ChoreLog now.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: TRY })).toBeInTheDocument()
    expect(getLogin()).toBeNull()
  })

  it('is not there for someone with an invite', async () => {
    setUp('/register?code=BCDFGHJK', {
      'GET /api/group/invite/BCDFGHJK': { body: { household: { name: 'Flat 4B' } } },
    })

    expect(await screen.findByText('You are invited to Flat 4B')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: TRY })).not.toBeInTheDocument()
  })
})

describe('in a trial', () => {
  it('People says that nobody can be invited', async () => {
    openTrial('/people')

    expect(await screen.findByText(/^In a trial you can't invite anyone\./)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Invite someone' })).not.toBeInTheDocument()
  })

  it('the settings have the names and the time zone, and nothing that needs an account', async () => {
    openTrial('/people/settings')

    expect(await screen.findByRole('textbox', { name: 'Your name' })).toHaveValue('Nora')
    expect(screen.getByRole('textbox', { name: 'Household name' })).toHaveValue('The Treehouse')
    for (const name of [/email/i, /password/i, /log out/i, /leave/i, /delete/i]) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
  })

  it('"Make an account" ends it after a question, also on a phone that had a login, and "Cancel" goes back', async () => {
    localStorage.setItem('chorelog.hadLogin', 'yes')
    const { fetchMock, user } = openTrial('/points')
    const note = within(await screen.findByRole('complementary', { name: 'Trial' }))

    await user.click(note.getByRole('button', { name: 'Make an account' }))
    expect(note.getByText(/^End the trial and make an account\?/)).toHaveFocus()
    await user.click(note.getByRole('button', { name: 'Cancel' }))
    expect(note.getByRole('button', { name: 'Make an account' })).toHaveFocus()
    expect(sentBodies(fetchMock, 'POST', '/api/auth/logout')).toHaveLength(0)

    await user.click(note.getByRole('button', { name: 'Make an account' }))
    await user.click(note.getByRole('button', { name: 'End the trial' }))

    expect(await screen.findByRole('heading', { name: 'Make an account' })).toBeInTheDocument()
    expect(screen.queryByText(OVER)).not.toBeInTheDocument()
    expect(getLogin()).toBeNull()
  })

  it('stays open when the API does not answer the end', async () => {
    const { user } = openTrial('/', {
      'POST /api/auth/logout': { status: 503, body: { error: 'The database is down.' } },
    })
    await user.click(await screen.findByRole('button', { name: 'Make an account' }))
    await user.click(screen.getByRole('button', { name: 'End the trial' }))

    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()
    expect(getLogin()).not.toBeNull()
  })
})

describe('the end', () => {
  it('is told on the login page, also when the app opens a day later', async () => {
    openTrial('/', { 'GET /api/auth/me': ended })

    expect(await screen.findByText(OVER)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: TRY })).toBeInTheDocument()
    expect(getLogin()).toBeNull()
  })

  it('is told when it comes in the middle, or in another tab', async () => {
    openTrial('/people')
    await screen.findByText('Elias')

    localStorage.removeItem('chorelog.login')
    window.dispatchEvent(new Event('storage'))

    expect(await screen.findByText(OVER)).toBeInTheDocument()
  })

  it('a real login that ends after a trial reads its own words', async () => {
    const { routes, user } = openTrial('/', { 'GET /api/auth/me': ended })
    await screen.findByText(OVER)
    routes['POST /api/auth/login'] = { body: { user: { id: 1 } } }
    routes['GET /api/auth/me'] = { body: { user: alp } }
    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.type(screen.getByLabelText('Password'), 'my-pass-12{Enter}')
    await screen.findByRole('heading', { name: 'Your household' })

    localStorage.removeItem('chorelog.login')
    window.dispatchEvent(new Event('storage'))

    await waitFor(() =>
      expect(screen.getByText('You were logged out. Log in again.')).toBeInTheDocument(),
    )
  })

  it('is in the day and time of the household', () => {
    const group = { trialEndsAt: '2026-12-25T23:30:00Z', timeZone: 'Europe/Oslo' }

    expect(trialEndText(group, '2026-12-25')).toMatch(/^tomorrow at (00:30|12:30.AM)$/)
    expect(trialEndText(group, '2026-12-26')).toMatch(/^today at (00:30|12:30.AM)$/)
  })
})
