// The settings: your name, email and password, log out, log out everywhere and
// the account delete, then the household's name and time zone, and leaving it.
// Through the whole app with a fake API.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getLogin, markLogin } from '../api/request'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

const mia = { id: 2, username: 'Mia', role: 'owner' }
const alp = { id: 1, username: 'Alp', role: 'member' }
const sam = { id: 3, username: 'Sam', role: 'member' }

// role: Alp's role.
function setUp({ role = 'member', timeZone = 'Europe/Oslo', members, routes: extra = {} } = {}) {
  markLogin()
  const group = { ...alpInFlat.group, timeZone }
  const routes = {
    'GET /api/auth/me': { body: { user: { ...alpInFlat, role, group } } },
    'GET /api/group': {
      body: { group: { ...group, inviteCode: null, members: members ?? [mia, { ...alp, role }] } },
    },
    ...extra,
  }
  const fetchMock = mockApi(routes)
  renderApp('/people/settings')
  return { routes, fetchMock, user: userEvent.setup() }
}

function loads(fetchMock, url) {
  return sentBodies(fetchMock, 'GET', url).length
}

function section(name) {
  return screen.getByRole('heading', { name }).closest('section')
}

describe('the settings page', () => {
  it('has two groups, "You" and "The household", and goes back to People with the arrow', async () => {
    const { user } = setUp({ role: 'admin' })

    await screen.findByRole('heading', { level: 1, name: 'Settings' })
    const you = within(screen.getByRole('region', { name: 'You' }))
    const household = within(screen.getByRole('region', { name: 'The household' }))
    expect(you.getByRole('textbox', { name: 'Your name' })).toHaveValue('Alp')
    expect(you.getByRole('button', { name: 'Log out' })).toBeInTheDocument()
    expect(await you.findByRole('button', { name: 'Delete account' })).toBeInTheDocument()
    expect(household.getByRole('textbox', { name: 'Household name' })).toHaveValue('Flat 4B')
    expect(household.getByRole('button', { name: 'Leave household' })).toBeInTheDocument()
    // The color is on People.
    expect(screen.queryByRole('group', { name: 'Your color' })).not.toBeInTheDocument()

    const tabs = within(screen.getByRole('navigation', { name: 'Main' }))
    expect(tabs.getByRole('link', { name: 'People' })).toHaveAttribute('aria-current', 'page')
    await user.click(screen.getByRole('link', { name: 'Back to People' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'People' })).toHaveFocus()
  })
})

describe('you', () => {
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

    // The Save button goes away: the focus moves to the heading of the group.
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 2, name: 'You' })).toHaveFocus(),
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
        'PATCH /api/auth/password': { body: { message: 'Password changed.' } },
      },
    })

    await user.click(await screen.findByRole('button', { name: 'Change password' }))
    const before = getLogin()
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
    // A new login: an answer to the old one must not log out.
    expect(getLogin()).not.toBeNull()
    expect(getLogin()).not.toBe(before)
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
    expect(getLogin()).not.toBeNull()
    const field = screen.getByLabelText('Current password')
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription('Your current password is wrong.')
    await waitFor(() => expect(field).toHaveFocus())
  })

  it('says that the new password may work when the answer to the change got lost', async () => {
    const { routes, user } = setUp({
      routes: {
        'PATCH /api/auth/password': () => {
          throw new TypeError('Failed to fetch')
        },
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Change password' }))
    await user.type(screen.getByLabelText('Current password'), 'my-pass-12')
    await user.type(screen.getByLabelText(/^New password \(/), 'new-pass-99')
    await user.type(screen.getByLabelText('New password again'), 'new-pass-99')
    await user.click(screen.getByRole('button', { name: 'Save password' }))
    await screen.findByText(/^Can't reach ChoreLog/)

    // It was saved, so the login of this phone is old.
    const ended = { status: 401, body: { error: 'Log in again.' } }
    routes['PATCH /api/auth/password'] = ended
    routes['GET /api/auth/me'] = ended
    await user.click(screen.getByRole('button', { name: 'Save password' }))

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByText(/Your new password may be saved already/)).toBeInTheDocument()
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

    expect(await screen.findByText('new@test.com')).toBeInTheDocument()
    expect(await findMessage('status', 'Saved new@test.com.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/auth/email')).toEqual([
      { email: 'new@test.com', currentPassword: 'my-pass-12' },
    ])
    expect(screen.queryByLabelText('New email')).not.toBeInTheDocument()
  })

  it('marks the field of a name that the API refuses', async () => {
    const text = 'Username needs a character that people can see.'
    const { user } = setUp({
      routes: { 'PATCH /api/auth/me': { status: 400, body: { error: text } } },
    })
    const name = await screen.findByLabelText('Your name')
    await user.clear(name)
    await user.type(name, '\u2800{Enter}')

    await waitFor(() => expect(name).toHaveAttribute('aria-invalid', 'true'))
    expect(name).toHaveAccessibleDescription(text)
  })

  it('shows a taken email and a wrong password each at their own field', async () => {
    const { routes, user } = setUp({
      routes: {
        'PATCH /api/auth/email': {
          status: 409,
          body: { error: 'That email is already registered.' },
        },
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Change email' }))
    const email = screen.getByLabelText('New email')
    const password = screen.getByLabelText('Current password')
    await user.type(email, 'mia@test.com')
    await user.type(password, 'my-pass-12')
    await user.click(screen.getByRole('button', { name: 'Save email' }))

    await waitFor(() => expect(email).toHaveAttribute('aria-invalid', 'true'))
    expect(email).toHaveAccessibleDescription('That email is already registered.')
    expect(password).not.toHaveAttribute('aria-invalid', 'true')

    routes['PATCH /api/auth/email'] = {
      status: 400,
      body: { error: 'Your current password is wrong.' },
    }
    await user.click(screen.getByRole('button', { name: 'Save email' }))
    await waitFor(() => expect(password).toHaveAttribute('aria-invalid', 'true'))
    expect(email).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('logs out', async () => {
    const { user, fetchMock } = setUp()

    await user.click(await screen.findByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(getLogin()).toBeNull()
    expect(sentBodies(fetchMock, 'POST', '/api/auth/logout')).toHaveLength(1)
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
    expect(getLogin()).toBeNull()
    expect(sent()).toHaveLength(1)
  })

  it('Cancel on "Log out everywhere" sends nothing and puts the focus back on its button', async () => {
    const { user, fetchMock } = setUp()

    await user.click(await screen.findByRole('button', { name: 'Log out everywhere' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByText(/^Log out on every phone/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log out everywhere' })).toHaveFocus()
    expect(sentBodies(fetchMock, 'POST', '/api/auth/logout-everywhere')).toHaveLength(0)
    expect(getLogin()).not.toBeNull()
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
    expect(getLogin()).not.toBeNull()
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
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
    expect(getLogin()).toBeNull()
    expect(sentBodies(fetchMock, 'DELETE', '/api/auth/me')).toEqual([
      { currentPassword: 'my-pass-123', deletesHousehold: false },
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
    expect(getLogin()).not.toBeNull()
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

  it('an owner with others must hand the household over before a delete, on People', async () => {
    const { user } = setUp({ role: 'owner', members: [{ ...alp, role: 'owner' }, sam] })

    expect(
      await screen.findByText(
        /You own Flat 4B. To delete your account, make someone else the owner first/,
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete account' })).not.toBeInTheDocument()

    await user.click(within(section('Delete account')).getByRole('link', { name: 'Go to People' }))
    expect(await screen.findByRole('button', { name: 'Manage Sam' })).toBeInTheDocument()
  })
})

describe('the household', () => {
  it('saves a new name on its own, loads the user again and moves the focus on', async () => {
    const { routes, fetchMock, user } = setUp({ role: 'owner' })
    routes['PATCH /api/group'] = () => {
      const home = { ...alpInFlat, role: 'owner', group: { ...alpInFlat.group, name: 'Home' } }
      routes['GET /api/auth/me'] = { body: { user: home } }
      return { body: {} }
    }
    const field = await screen.findByRole('textbox', { name: 'Household name' })
    // "Save" comes with a change.
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()

    await user.clear(field)
    await user.type(field, '  Home ')
    const meLoads = loads(fetchMock, '/api/auth/me')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await findMessage('status', 'Saved Home.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/group')).toEqual([{ name: 'Home' }])
    expect(loads(fetchMock, '/api/auth/me')).toBe(meLoads + 1)
    expect(screen.getByRole('heading', { level: 2, name: 'The household' })).toHaveFocus()
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument(),
    )
  })

  it('refuses a name of only spaces, and marks the field', async () => {
    const { fetchMock, user } = setUp({ role: 'admin' })
    const field = await screen.findByRole('textbox', { name: 'Household name' })

    await user.clear(field)
    await user.type(field, '   ')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await findMessage('alert', 'Give the household a name.')).toBeInTheDocument()
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(sentBodies(fetchMock, 'PATCH', '/api/group')).toEqual([])
  })

  it('saves a new time zone on its own, and lists the zone of now also when the browser does not know it', async () => {
    const { routes, fetchMock, user } = setUp({ role: 'owner', timeZone: 'UTC' })
    routes['PATCH /api/group'] = { body: {} }
    const zone = await screen.findByRole('combobox', { name: 'Time zone' })
    expect(zone).toHaveValue('UTC')
    expect(zone).toHaveAccessibleDescription('The week resets on Monday at midnight in this zone.')

    await user.selectOptions(zone, 'Asia/Tokyo')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await findMessage('status', 'Saved Asia/Tokyo.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/group')).toEqual([{ timeZone: 'Asia/Tokyo' }])
  })

  it('a member reads the name and the zone, and who can change them', async () => {
    setUp({ members: [mia, alp, { ...sam, role: 'admin' }] })

    expect(await screen.findByText('To change it, ask Mia or Sam.')).toBeInTheDocument()
    const household = within(screen.getByRole('region', { name: 'The household' }))
    expect(household.getByText('Flat 4B')).toBeInTheDocument()
    expect(
      household.getByText(/^The week resets on Monday at midnight, Europe\/Oslo/),
    ).toBeVisible()
    expect(household.queryByRole('textbox')).not.toBeInTheDocument()
    expect(household.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('says when the people do not load, and shows the rest after "Try again"', async () => {
    const { routes, user } = setUp({
      routes: { 'GET /api/group': { status: 503, body: { error: 'The database is down.' } } },
    })
    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Leave household' })).not.toBeInTheDocument()

    routes['GET /api/group'] = { body: { group: { ...alpInFlat.group, members: [mia, alp] } } }
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('button', { name: 'Leave household' })).toBeInTheDocument()
  })
})

describe('leaving the household', () => {
  it("doesn't let an owner leave while others are in the household", async () => {
    setUp({
      role: 'owner',
      members: [{ id: 1, username: 'Alp', role: 'owner' }, sam],
    })

    expect(
      await screen.findByText(/^You own this household. To leave it, make someone else the owner/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Leave household' })).not.toBeInTheDocument()
  })

  it('tells the last one that the household is deleted for good, and then deletes it', async () => {
    const { routes, fetchMock, user } = setUp({
      role: 'owner',
      members: [{ id: 1, username: 'Alp', role: 'owner' }],
      routes: { 'POST /api/group/leave': { body: { message: 'You have left the household.' } } },
    })

    await user.click(await screen.findByRole('button', { name: 'Leave household' }))

    expect(
      screen.getByText(
        /^Leave Flat 4B\? You are the last one here, so Flat 4B is deleted for good, with all its chores, logs and notes/,
      ),
    ).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/group/leave')).toEqual([])
    routes['GET /api/auth/me'] = { body: { user: { ...alpInFlat, groupId: null, group: null } } }
    await user.click(screen.getByRole('button', { name: 'Leave and delete it' }))

    expect(await screen.findByRole('heading', { name: 'Your household' })).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/group/leave')).toEqual([{ deletesHousehold: true }])
  })

  it('a member who just became the last one reads the other question before anything is deleted', async () => {
    const { routes, fetchMock, user } = setUp({ members: [mia, alp] })
    await user.click(await screen.findByRole('button', { name: 'Leave household' }))
    const last = { ...alp, role: 'owner' }
    routes['POST /api/group/leave'] = {
      status: 409,
      body: { error: 'You are the last one in Flat 4B now. Nothing is deleted yet.' },
    }
    routes['GET /api/group'] = { body: { group: { ...alpInFlat.group, members: [last] } } }
    routes['GET /api/auth/me'] = { body: { user: { ...alpInFlat, role: 'owner' } } }

    await user.click(screen.getByRole('button', { name: 'Leave household' }))

    expect(await findMessage('alert', 'Nothing is deleted yet.')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Leave and delete it' })).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/group/leave')).toEqual([{ deletesHousehold: false }])
  })

  it('clears the error of a failed leave on "Cancel"', async () => {
    const { routes, user } = setUp({
      members: [mia, { id: 1, username: 'Alp', role: 'member' }],
    })
    routes['POST /api/group/leave'] = { status: 503, body: { error: 'The database is down.' } }
    await user.click(await screen.findByRole('button', { name: 'Leave household' }))
    await user.click(screen.getByRole('button', { name: 'Leave household' }))
    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByText('The database is down.')).not.toBeInTheDocument()
  })

  it('leaves after the confirm step and goes to the start page', async () => {
    const { routes, user } = setUp({
      members: [mia, { id: 1, username: 'Alp', role: 'member' }],
    })
    routes['POST /api/group/leave'] = { body: { message: 'You have left the household.' } }

    await user.click(await screen.findByRole('button', { name: 'Leave household' }))
    expect(screen.getByText(/Leave Flat 4B\?/)).toBeInTheDocument()
    routes['GET /api/auth/me'] = {
      body: { user: { ...alpInFlat, role: null, groupId: null, group: null } },
    }
    const confirm = screen.getAllByRole('button', { name: 'Leave household' }).at(-1)
    await user.click(confirm)

    expect(await screen.findByRole('heading', { name: 'Your household' })).toBeInTheDocument()
    // They know it: they did it themselves.
    expect(screen.queryByText(/any more/)).not.toBeInTheDocument()
  })
})
