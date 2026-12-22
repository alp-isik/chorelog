// The account settings: the name, email and password changes, log out, log
// out everywhere and the account delete. Through the whole app with a fake
// API. Leaving the household is in src/household/household.test.jsx.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getToken, saveToken } from '../api/request'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

const mia = { id: 2, username: 'Mia', role: 'owner' }
const alp = { id: 1, username: 'Alp', role: 'member' }

function setUp({ routes: extra = {} } = {}) {
  saveToken('tok')
  const routes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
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
  renderApp('/profile/settings')
  return { routes, fetchMock, user: userEvent.setup() }
}

function section(name) {
  return screen.getByRole('heading', { name }).closest('section')
}

describe('account settings', () => {
  it('goes back to the profile with the arrow, and keeps the Profile tab open', async () => {
    const { user } = setUp({
      routes: {
        'GET /api/group/points?period=month': {
          body: { period: 'month', since: null, timeZone: 'Europe/Oslo', members: [] },
        },
        'GET /api/group/points?period=all': {
          body: { period: 'all', since: null, timeZone: 'Europe/Oslo', members: [] },
        },
        'GET /api/completions': { body: { completions: [] } },
      },
    })

    await screen.findByRole('heading', { level: 1, name: 'Account settings' })
    const tabs = within(screen.getByRole('navigation', { name: 'Main' }))
    expect(tabs.getByRole('link', { name: 'Profile' })).toHaveAttribute('aria-current', 'page')

    await user.click(screen.getByRole('link', { name: 'Back to profile' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Alp' })).toHaveFocus()
    expect(screen.queryByRole('textbox', { name: 'Your name' })).not.toBeInTheDocument()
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

    // The Save button goes away: the focus moves to the heading.
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Account settings' })).toHaveFocus(),
    )
    expect(sentBodies(fetchMock, 'PATCH', '/api/auth/me')).toEqual([{ username: 'Alpi' }])
    expect(await findMessage('status', 'Saved Alpi.')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Your name' })).toHaveValue('Alpi'),
    )
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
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
    expect(await findMessage('status', 'Saved new@test.com.')).toBeInTheDocument()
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
    expect(screen.getByRole('heading', { name: 'Account settings' })).toBeInTheDocument()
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

  it('an owner with others must hand the household over before a delete, on the Household page', async () => {
    const { user } = setUp({
      routes: { 'GET /api/auth/me': { body: { user: { ...alpInFlat, role: 'owner' } } } },
    })

    expect(
      await screen.findByText(
        /You own Flat 4B. To delete your account, make someone else the owner first/,
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete account' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Go to the household' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Flat 4B' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Back to account settings' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Account settings' }),
    ).toBeInTheDocument()
  })

  it('has no color and no way to leave: those are on Profile and on the Household page', async () => {
    setUp()

    expect(await screen.findByRole('button', { name: 'Delete account' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Leave household' })).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Your color' })).not.toBeInTheDocument()
  })
})
