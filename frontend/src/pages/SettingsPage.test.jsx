// The settings: your name, email and password, log out and log out everywhere, then the
// household's name and time zone for an admin, and the account delete.
// Through the whole app with a fake API.

import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getLogin, markLogin } from '../auth/loginMark'
import {
  alpInFlat,
  findMessage,
  mockApi,
  onAComputer,
  onAPhone,
  renderApp,
  sentBodies,
} from '../test/helpers'

const mia = { id: 2, username: 'Mia', role: 'owner' }
const alp = { id: 1, username: 'Alp', role: 'member' }
const sam = { id: 3, username: 'Sam', role: 'member' }

// role: Alp's role.
function setUp({ role = 'member', timeZone = 'Europe/Oslo', members, routes: extra = {} } = {}) {
  markLogin()
  const household = { ...alpInFlat.household, timeZone }
  const routes = {
    'GET /api/auth/me': { body: { user: { ...alpInFlat, role, household } } },
    'GET /api/household': {
      body: {
        household: { ...household, inviteCode: null, members: members ?? [mia, { ...alp, role }] },
      },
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
  it('has the household before the delete on a phone, and what is rare in its own column on a computer', async () => {
    const order = async () => {
      setUp({ role: 'admin' })
      await screen.findByRole('button', { name: 'Delete account' })
      return screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    }
    onAPhone()
    expect(await order()).toEqual(['You', 'Account', 'The household'])
    cleanup()
    onAComputer()
    expect(await order()).toEqual(['You', 'The household', 'Account'])
  })

  it('keeps what is typed when the window gets wide or narrow, such as a tablet that turns', async () => {
    for (const [before, after] of [
      [onAPhone, onAComputer],
      [onAComputer, onAPhone],
    ]) {
      before()
      const { fetchMock, user } = setUp({ role: 'admin' })
      const name = await screen.findByRole('textbox', { name: 'Your name' })
      await user.type(name, 'e')
      await user.click(screen.getByRole('button', { name: /password/i }))
      await user.type(screen.getByLabelText('Current password'), 'old-secret')

      act(after)

      expect(screen.getByRole('textbox', { name: 'Your name' })).toHaveValue('Alpe')
      expect(screen.getByLabelText('Current password')).toHaveValue('old-secret')
      // Half a name is not saved: the person is still on the page.
      expect(sentBodies(fetchMock, 'PATCH', '/api/auth/me')).toEqual([])
      cleanup()
    }
  })

  it('has a card for you, the account and the household for an admin, "Delete account" last, and goes back to People with the arrow', async () => {
    const { user } = setUp({ role: 'admin' })

    await screen.findByRole('heading', { level: 1, name: 'Settings' })
    const you = within(screen.getByRole('region', { name: 'You' }))
    const household = within(screen.getByRole('region', { name: 'The household' }))
    expect(you.getByRole('textbox', { name: 'Your name' })).toHaveValue('Alp')
    const account = within(screen.getByRole('region', { name: 'Account' }))
    expect(account.getByRole('button', { name: 'Log out' })).toBeInTheDocument()
    expect(household.getByRole('textbox', { name: 'Household name' })).toHaveValue('Flat 4B')
    await screen.findByRole('button', { name: 'Delete account' })
    const buttons = within(screen.getByRole('main')).getAllByRole('button')
    expect(buttons.at(-1)).toHaveTextContent('Delete account')
    // The color is on People, and so is the way out of the household.
    expect(screen.queryByRole('button', { name: 'Leave household' })).not.toBeInTheDocument()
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

    // The Save button goes away: the focus moves to the heading of the household.
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 2, name: 'You' })).toHaveFocus(),
    )
    expect(sentBodies(fetchMock, 'PATCH', '/api/auth/me')).toEqual([{ username: 'Alpi' }])
    expect(await findMessage('status', 'Saved your name.')).toBeInTheDocument()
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
      await findMessage('status', 'Saved your password. Other phones are logged out.'),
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

  it('says only that the login ended, once the app knows that the lost change was not saved', async () => {
    const { routes, fetchMock, user } = setUp({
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

    // The old login still works, so the password is the old one. Much later, this login ends.
    const reads = loads(fetchMock, '/api/auth/me')
    const comeBack = () => act(async () => document.dispatchEvent(new Event('visibilitychange')))
    await comeBack()
    expect(loads(fetchMock, '/api/auth/me')).toBe(reads + 1)
    routes['GET /api/auth/me'] = { status: 401, body: { error: 'Log in again.' } }
    await comeBack()

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByText('You were logged out. Log in again.')).toBeInTheDocument()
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
    expect(await findMessage('status', 'Saved your email.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/auth/email')).toEqual([
      { email: 'new@test.com', currentPassword: 'my-pass-12' },
    ])
    expect(screen.queryByLabelText('New email')).not.toBeInTheDocument()
  })

  it('marks the field of a name that the API refuses, and moves the focus there', async () => {
    const text = 'Username needs a character that people can see.'
    const { user } = setUp({
      routes: { 'PATCH /api/auth/me': { status: 400, body: { error: text } } },
    })
    const name = await screen.findByLabelText('Your name')
    await user.clear(name)
    await user.type(name, '\u2800')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(name).toHaveAttribute('aria-invalid', 'true'))
    expect(name).toHaveAccessibleDescription(text)
    await waitFor(() => expect(name).toHaveFocus())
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

  // A late answer would close the form that is open by then.
  it('keeps the email form open while a slow save runs', async () => {
    let answer
    const { user } = setUp({
      routes: { 'PATCH /api/auth/email': () => new Promise((resolve) => (answer = resolve)) },
    })
    await user.click(await screen.findByRole('button', { name: 'Change email' }))
    await user.type(screen.getByLabelText('New email'), 'new@test.com')
    await user.type(screen.getByLabelText('Current password'), 'my-pass-12')
    await user.click(screen.getByRole('button', { name: 'Save email' }))

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByLabelText('New email')).toHaveValue('new@test.com')

    answer({ body: { email: 'new@test.com' } })
    await waitFor(() => expect(screen.queryByLabelText('New email')).not.toBeInTheDocument())
  })

  it('keeps the password form open while a slow save runs', async () => {
    let answer
    const { user } = setUp({
      routes: { 'PATCH /api/auth/password': () => new Promise((resolve) => (answer = resolve)) },
    })
    await user.click(await screen.findByRole('button', { name: 'Change password' }))
    await user.type(screen.getByLabelText('Current password'), 'old-pass-1')
    await user.type(screen.getByLabelText(/^New password \(/), 'new-pass-99')
    await user.type(screen.getByLabelText('New password again'), 'new-pass-99')
    await user.click(screen.getByRole('button', { name: 'Save password' }))

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByLabelText('Current password')).toHaveValue('old-pass-1')

    answer({ body: { message: 'Password changed.' } })
    await waitFor(() => expect(screen.queryByLabelText('Current password')).not.toBeInTheDocument())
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
    expect(screen.getByText('Your account is deleted.')).toBeInTheDocument()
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
    routes['PATCH /api/household'] = () => {
      const home = {
        ...alpInFlat,
        role: 'owner',
        household: { ...alpInFlat.household, name: 'Home' },
      }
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

    expect(await findMessage('status', 'Saved the household name.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/household')).toEqual([{ name: 'Home' }])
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
    expect(sentBodies(fetchMock, 'PATCH', '/api/household')).toEqual([])
  })

  it('saves a new time zone on its own, and lists the zone of now also when the browser does not know it', async () => {
    const { routes, fetchMock, user } = setUp({ role: 'owner', timeZone: 'UTC' })
    routes['PATCH /api/household'] = { body: {} }
    const zone = await screen.findByRole('combobox', { name: 'Time zone' })
    expect(zone).toHaveValue('UTC')
    expect(zone).toHaveAccessibleDescription(
      'A new day starts at midnight here, for everyone at home.',
    )

    await user.selectOptions(zone, 'Asia/Tokyo')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await findMessage('status', 'Saved the time zone.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/household')).toEqual([{ timeZone: 'Asia/Tokyo' }])
  })

  it('is not in the settings of a member, who can change nothing there', async () => {
    setUp()

    await screen.findByRole('button', { name: 'Delete account' })
    expect(screen.queryByRole('region', { name: 'The household' })).not.toBeInTheDocument()
  })

  it('says when the people do not load, and shows the rest after "Try again"', async () => {
    const { routes, user } = setUp({
      routes: { 'GET /api/household': { status: 503, body: { error: 'The database is down.' } } },
    })
    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete account' })).not.toBeInTheDocument()

    routes['GET /api/household'] = {
      body: { household: { ...alpInFlat.household, members: [mia, alp] } },
    }
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('button', { name: 'Delete account' })).toBeInTheDocument()
  })
})

describe('leaving the page with something typed', () => {
  const tapPoints = (user) => user.click(screen.getByRole('link', { name: 'Points' }))

  it('saves a changed name once, and says so on the next page', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['PATCH /api/auth/me'] = () => {
      routes['GET /api/auth/me'] = { body: { user: { ...alpInFlat, username: 'Alp B' } } }
      return { body: {} }
    }
    await user.type(await screen.findByRole('textbox', { name: 'Your name' }), ' B')
    await tapPoints(user)

    expect(await findMessage('status', 'Saved your name.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/auth/me')).toEqual([{ username: 'Alp B' }])
  })

  // The page that opens loads the user at the moment of the save.
  it('keeps the saved name when an older answer about the user comes last', async () => {
    const { routes, user } = setUp()
    await user.type(await screen.findByRole('textbox', { name: 'Your name' }), ' B')
    const before = routes['GET /api/auth/me']
    let answerLate
    routes['PATCH /api/auth/me'] = { body: {} }
    routes['GET /api/auth/me'] = () => {
      routes['GET /api/auth/me'] = { body: { user: { ...alpInFlat, username: 'Alp B' } } }
      return new Promise((resolve) => (answerLate = () => resolve(before)))
    }
    await user.click(screen.getByRole('link', { name: 'People' }))
    const you = within(await screen.findByRole('region', { name: 'You' }))
    expect(await you.findByText('Alp B')).toBeInTheDocument()

    await act(async () => answerLate())

    expect(you.getByText('Alp B')).toBeInTheDocument()
  })

  it('saves nothing half typed when someone else changes the name and the zone meanwhile', async () => {
    const { routes, fetchMock, user } = setUp({ role: 'admin' })
    const name = await screen.findByRole('textbox', { name: 'Household name' })
    await user.clear(name)
    await user.type(name, 'Our ho')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Time zone' }), 'Asia/Tokyo')
    const household = { ...alpInFlat.household, name: 'Home', timeZone: 'Europe/Paris' }
    routes['GET /api/auth/me'] = { body: { user: { ...alpInFlat, role: 'admin', household } } }

    document.dispatchEvent(new Event('visibilitychange'))

    expect(await screen.findByDisplayValue('Home')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Time zone' })).toHaveValue('Europe/Paris')
    expect(sentBodies(fetchMock, 'PATCH', '/api/household')).toEqual([])
  })

  it('says at the top that the name was not saved', async () => {
    const { user } = setUp({
      routes: { 'PATCH /api/auth/me': { status: 503, body: { error: 'The database is down.' } } },
    })
    await user.type(await screen.findByRole('textbox', { name: 'Your name' }), ' B')
    await tapPoints(user)

    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()
  })

  it('saves nothing when nothing was changed, or the name is empty', async () => {
    const { fetchMock, user } = setUp({ role: 'owner' })
    await user.clear(await screen.findByRole('textbox', { name: 'Household name' }))
    await tapPoints(user)

    await screen.findByRole('heading', { level: 1, name: 'Points' })
    expect(sentBodies(fetchMock, 'PATCH', '/api/auth/me')).toEqual([])
    expect(sentBodies(fetchMock, 'PATCH', '/api/household')).toEqual([])
  })

  it('saves a picked time zone', async () => {
    const { fetchMock, user } = setUp({
      role: 'owner',
      routes: { 'PATCH /api/household': { body: {} } },
    })
    await user.selectOptions(
      await screen.findByRole('combobox', { name: 'Time zone' }),
      'Asia/Tokyo',
    )
    await tapPoints(user)

    await waitFor(() =>
      expect(sentBodies(fetchMock, 'PATCH', '/api/household')).toEqual([
        { timeZone: 'Asia/Tokyo' },
      ]),
    )
  })

  it.each([
    ['Change email', 'New email', 'Your email is not changed.'],
    ['Change password', /^New password \(/, 'Your password is not changed.'],
  ])('%s: says that nothing changed', async (button, field, words) => {
    const { user } = setUp()
    await user.click(await screen.findByRole('button', { name: button }))
    await user.type(screen.getByLabelText(field), 'something')
    await tapPoints(user)

    expect(await findMessage('status', words)).toBeInTheDocument()
  })
})
