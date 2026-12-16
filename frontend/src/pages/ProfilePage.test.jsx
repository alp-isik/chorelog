// The profile page: your points and place, streak, usual chores, your own
// logs, the name change and log out. Through the whole app with a fake API.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getToken, saveToken } from '../api'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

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
    expect(within(week).getByText('Logs').nextSibling).toHaveTextContent('2')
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
    // Take out bins only once: not usual yet.
    expect(usual.map((item) => item.textContent)).toEqual(['Dishes2 times'])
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
    // Its logs still count in your logs.
    expect(within(section('Your logs')).getAllByRole('listitem')).toHaveLength(5)
  })

  it('counts a streak of today and yesterday', async () => {
    setUp({ logs: [logOf(alp, dishes, 0), logOf(alp, dishes, 24), logOf(mia, dishes, 48)] })

    expect(await screen.findByText('2 days in a row')).toBeInTheDocument()
  })

  it('says what will show when you have no logs yet', async () => {
    setUp({ logs: [logOf(mia, dishes, 1)] })

    expect(await screen.findByText(/No streak yet/)).toBeInTheDocument()
    expect(screen.getByText('Nothing logged yet.')).toBeInTheDocument()
    expect(
      screen.getByText('The chores you log twice or more in 30 days show up here.'),
    ).toBeInTheDocument()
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

    // The Save button goes away: the focus moves to the heading with the new name.
    expect(await screen.findByRole('heading', { name: 'Alpi' })).toHaveFocus()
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

    expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()
    routes['GET /api/completions'] = { body: { completions: [] } }
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
  })

  it('changes the password after checking the new one twice in the browser', async () => {
    const { fetchMock, user } = setUp({
      routes: {
        'PATCH /api/auth/password': { body: { message: 'Password changed.', token: 'new-tok' } },
      },
    })

    await user.click(await screen.findByRole('button', { name: 'Change password' }))
    // The button that opened the form is gone: the focus is in its first field.
    expect(screen.getByLabelText('Current password')).toHaveFocus()
    await user.type(screen.getByLabelText('Current password'), 'old-pass-1')
    await user.type(screen.getByLabelText(/^New password \(/), 'new-pass-99')
    await user.type(screen.getByLabelText('New password again'), 'new-pass-98')
    await user.click(screen.getByRole('button', { name: 'Save password' }))

    expect(await findMessage('alert', "The new passwords don't match.")).toBeInTheDocument()
    expect(screen.getByLabelText('New password again')).toHaveAccessibleDescription(
      "The new passwords don't match.",
    )
    expect(sentBodies(fetchMock, 'PATCH', '/api/auth/password')).toEqual([])

    await user.clear(screen.getByLabelText('New password again'))
    await user.type(screen.getByLabelText('New password again'), 'new-pass-99')
    await user.click(screen.getByRole('button', { name: 'Save password' }))

    expect(
      await findMessage('status', 'Password changed. Other phones are logged out.'),
    ).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/auth/password')).toEqual([
      { currentPassword: 'old-pass-1', newPassword: 'new-pass-99' },
    ])
    expect(screen.queryByLabelText('Current password')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Change password' })).toHaveFocus()
    // The old token stops working on the server, so this phone keeps the new one.
    expect(getToken()).toBe('new-tok')
  })

  it('shows a wrong current password, and stays logged in', async () => {
    const { user } = setUp({
      routes: {
        'PATCH /api/auth/password': {
          status: 400,
          body: { error: 'Your current password is wrong.' },
        },
      },
    })

    await user.click(await screen.findByRole('button', { name: 'Change password' }))
    await user.type(screen.getByLabelText('Current password'), 'not-mine-1')
    await user.type(screen.getByLabelText(/^New password \(/), 'new-pass-99')
    await user.type(screen.getByLabelText('New password again'), 'new-pass-99')
    await user.click(screen.getByRole('button', { name: 'Save password' }))

    expect(await findMessage('alert', 'Your current password is wrong.')).toBeInTheDocument()
    expect(getToken()).toBe('tok')
  })

  it('changes the email and loads the user again', async () => {
    const { routes, fetchMock, user } = setUp({
      routes: { 'PATCH /api/auth/email': { body: { email: 'new@test.com' } } },
    })

    await user.click(await screen.findByRole('button', { name: 'Change email' }))
    await user.type(screen.getByLabelText('New email'), ' new@test.com ')
    await user.type(screen.getByLabelText('Current password'), 'my-pass-12')
    routes['GET /api/auth/me'] = { body: { user: { ...alpInFlat, email: 'new@test.com' } } }
    await user.click(screen.getByRole('button', { name: 'Save email' }))

    expect(await screen.findByText('Email: new@test.com')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/auth/email')).toEqual([
      { email: 'new@test.com', currentPassword: 'my-pass-12' },
    ])
    expect(screen.queryByLabelText('New email')).not.toBeInTheDocument()
  })

  it('logs out', async () => {
    const { user } = setUp()

    await user.click(await screen.findByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(getToken()).toBeNull()
  })

  it('logs out everywhere after a confirm step, this phone too', async () => {
    const { user, fetchMock } = setUp({
      routes: { 'POST /api/auth/logout-everywhere': { status: 204, body: null } },
    })
    const sent = () => sentBodies(fetchMock, 'POST', '/api/auth/logout-everywhere')

    await user.click(await screen.findByRole('button', { name: 'Log out everywhere' }))
    // The button that opened the step is gone: the focus is on the question.
    expect(screen.getByText(/^Log out on every phone and browser, this one too\?/)).toHaveFocus()
    expect(sent()).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Log out everywhere' }))

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(getToken()).toBeNull()
    expect(sent()).toHaveLength(1)
  })

  it('Cancel on "Log out everywhere" sends nothing and puts the focus back on its button', async () => {
    const { user, fetchMock } = setUp()

    await user.click(await screen.findByRole('button', { name: 'Log out everywhere' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByText(/^Log out on every phone/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log out everywhere' })).toHaveFocus()
    expect(sentBodies(fetchMock, 'POST', '/api/auth/logout-everywhere')).toHaveLength(0)
    expect(getToken()).toBe('tok')
  })

  it('shows the error when "Log out everywhere" fails, and stays logged in', async () => {
    const { user } = setUp({
      routes: {
        'POST /api/auth/logout-everywhere': {
          status: 503,
          body: { error: 'The database is not available.' },
        },
      },
    })

    await user.click(await screen.findByRole('button', { name: 'Log out everywhere' }))
    await user.click(screen.getByRole('button', { name: 'Log out everywhere' }))

    expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()
    expect(getToken()).toBe('tok')
    expect(screen.getByRole('heading', { name: 'Alp' })).toBeInTheDocument()
  })

  it('deletes the account with the password, then logs out', async () => {
    const { user, fetchMock } = setUp({
      routes: { 'DELETE /api/auth/me': { status: 204, body: null } },
    })

    await user.click(await screen.findByRole('button', { name: 'Delete account' }))
    expect(screen.getByText(/you leave Flat 4B/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Current password'), 'my-pass-123')
    await user.click(screen.getByRole('button', { name: 'Delete my account' }))

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(getToken()).toBeNull()
    expect(sentBodies(fetchMock, 'DELETE', '/api/auth/me')).toEqual([
      { currentPassword: 'my-pass-123' },
    ])
  })

  it('gives the delete warning with the password field, where the focus goes', async () => {
    const { user } = setUp()

    await user.click(await screen.findByRole('button', { name: 'Delete account' }))

    const field = screen.getByLabelText('Current password')
    expect(field).toHaveFocus()
    expect(field).toHaveAccessibleDescription(/Your account closes for good/)
  })

  it('shows a wrong password on delete, and stays logged in', async () => {
    const { user } = setUp({
      routes: {
        'DELETE /api/auth/me': {
          status: 400,
          body: { error: 'Your current password is wrong.' },
        },
      },
    })

    await user.click(await screen.findByRole('button', { name: 'Delete account' }))
    await user.type(screen.getByLabelText('Current password'), 'not-mine-1')
    await user.click(screen.getByRole('button', { name: 'Delete my account' }))

    expect(await findMessage('alert', 'Your current password is wrong.')).toBeInTheDocument()
    expect(getToken()).toBe('tok')
    // The field points to the warning and to the error.
    const field = screen.getByLabelText('Current password')
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription(/closes for good.*Your current password is wrong\./)
  })

  it('Cancel closes the delete form and puts the focus back on its button', async () => {
    const { user } = setUp()

    await user.click(await screen.findByRole('button', { name: 'Delete account' }))
    await user.click(within(section('Delete account')).getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByLabelText('Current password')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete account' })).toHaveFocus()
  })

  it('an owner with others must hand the household over before a delete', async () => {
    setUp({
      routes: { 'GET /api/auth/me': { body: { user: { ...alpInFlat, role: 'owner' } } } },
    })

    expect(
      await screen.findByText(
        /To leave it or delete your account, make someone else the owner first/,
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Delete account' })).not.toBeInTheDocument()
  })
})
