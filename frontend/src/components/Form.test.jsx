// What every form does with a wrong field, through the whole app with a fake API: the app's
// own words at the field, the focus in the first wrong one, and nothing sent. The browser
// says nothing: jsdom blocks a submit like a browser, so then no words would come.

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { saveToken } from '../api/request'
import { alp, alpInFlat, findMessage, mockApi, renderApp } from '../test/helpers'

const kitchen = { id: 1, name: 'Kitchen' }
const dishes = {
  id: 10,
  name: 'Dishes',
  basePoints: 2,
  priority: 'medium',
  hasOptions: false,
  requiresComment: false,
  membersAddOptions: false,
  category: kitchen,
  options: [],
}
// A part of the words at a wrong field.
const WRONG = /needs|Type|valid|Give|must|match|has 8/
const owner = { ...alpInFlat, role: 'owner' }

// me: the user who is logged in, or null.
function open(path, me, routes) {
  if (me) {
    saveToken('tok')
  }
  const fetchMock = mockApi({
    'GET /api/auth/me': { body: { user: me } },
    'GET /api/tasks': { body: { tasks: [dishes] } },
    'GET /api/categories': { body: { categories: [kitchen] } },
    'GET /api/group': {
      body: { group: { ...alpInFlat.group, members: [{ id: 1, username: 'Alp', role: 'owner' }] } },
    },
    ...routes,
  })
  renderApp(path)
  return { fetchMock, user: userEvent.setup() }
}

const tap = async (user, name) => user.click(await screen.findByRole('button', { name }))

async function fill(user, label, text) {
  const field = await screen.findByLabelText(label)
  await user.clear(field)
  if (text) {
    await user.type(field, text)
  }
}

// The words at the field go when it is right, before the form is sent again.
async function fillRight(user, label, text) {
  await fill(user, label, text)
  expect(screen.getByLabelText(label)).not.toHaveAttribute('aria-invalid', 'true')
  expect(screen.getByLabelText(label)).not.toHaveAccessibleDescription(WRONG)
}

// Taps the button of the form, and expects this one field to be wrong.
async function expectWrong(user, button, label, words) {
  await tap(user, button)
  expect(await findMessage('alert', words)).toBeInTheDocument()
  const field = screen.getByLabelText(label)
  expect(field).toHaveFocus()
  expect(field).toHaveAccessibleDescription(expect.stringContaining(words))
  expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(1)
}

function expectNothingSent(fetchMock) {
  const sent = fetchMock.mock.calls.filter(([, options]) => (options?.method ?? 'GET') !== 'GET')
  expect(sent).toEqual([])
}

describe('a wrong field', () => {
  it('on the login page', async () => {
    const { fetchMock, user } = open('/login', null)

    await expectWrong(user, 'Log in', 'Email', 'Type an email address.')
    await fill(user, 'Email', 'alp')
    await expectWrong(user, 'Log in', 'Email', 'That is not a valid email.')
    await fillRight(user, 'Email', 'alp@test.com')
    await expectWrong(user, 'Log in', 'Password', 'Type your password.')
    expectNothingSent(fetchMock)
  })

  it('on the page to make an account', async () => {
    const { fetchMock, user } = open('/register', null)
    const button = 'Make an account'
    const password = 'Password (at least 8 characters)'

    await expectWrong(user, button, 'Your name', 'Your name needs at least one letter.')
    await fillRight(user, 'Your name', 'Alp')
    await expectWrong(user, button, 'Email', 'Type an email address.')
    await fill(user, 'Email', 'alp@test')
    await expectWrong(user, button, 'Email', 'That is not a valid email.')
    await fillRight(user, 'Email', 'alp@test.com')
    await expectWrong(user, button, password, 'The password needs at least 8 characters.')
    await fill(user, password, 'test123')
    await expectWrong(user, button, password, 'The password needs at least 8 characters.')
    expectNothingSent(fetchMock)
  })

  it('on the page to start or join a household', async () => {
    const { fetchMock, user } = open('/start', alp)

    await expectWrong(user, 'Start household', 'Household name', 'Give the household a name.')
    await tap(user, 'Join with a code')
    await expectWrong(user, 'Join household', 'Invite code', 'The code has 8 letters and digits.')
    await tap(user, 'Delete account')
    await fillRight(user, 'Invite code', 'ABCD2345')
    await tap(user, 'Delete my account')
    expect(screen.getByLabelText('Current password')).toHaveFocus()
    expect(screen.getByLabelText('Current password')).toHaveAccessibleDescription(
      /Type your current password\.$/,
    )
    expectNothingSent(fetchMock)
  })

  it('in your name', async () => {
    const { fetchMock, user } = open('/people/settings', owner)

    await fill(user, 'Your name', '')
    await expectWrong(user, 'Save', 'Your name', 'Your name needs at least one letter.')
    // Back to the saved name takes "Save" away, and the error with it.
    await fillRight(user, 'Your name', 'Alp')
    expect(screen.getByLabelText('Your name')).not.toHaveAttribute('aria-invalid')
    expectNothingSent(fetchMock)
  })

  it('in a new email', async () => {
    const { fetchMock, user } = open('/people/settings', owner)

    await tap(user, /^Change email/)
    await expectWrong(user, 'Save email', 'New email', 'Type an email address.')
    await fill(user, 'New email', 'alp@')
    await expectWrong(user, 'Save email', 'New email', 'That is not a valid email.')
    await fillRight(user, 'New email', 'new@test.com')
    await expectWrong(user, 'Save email', 'Current password', 'Type your current password.')
    expectNothingSent(fetchMock)
  })

  it('in a new password, and in the password for a delete', async () => {
    const { fetchMock, user } = open('/people/settings', owner)
    const current = 'Current password'
    const newPassword = 'New password (at least 8 characters)'

    await tap(user, 'Change password')
    await expectWrong(user, 'Save password', current, 'Type your current password.')
    await fillRight(user, current, 'my-pass-123')
    await expectWrong(
      user,
      'Save password',
      newPassword,
      'The new password needs at least 8 characters.',
    )
    await fillRight(user, newPassword, 'test1234')
    await expectWrong(user, 'Save password', 'New password again', "The new passwords don't match.")
    await fillRight(user, 'New password again', 'test1234')
    await tap(user, 'Cancel')

    await tap(user, 'Delete account')
    await expectWrong(user, 'Delete my account', current, 'Type your current password.')
    expectNothingSent(fetchMock)
  })

  it('in the name of the household', async () => {
    const { fetchMock, user } = open('/people/settings', owner)

    await fill(user, 'Household name', '')
    await expectWrong(user, 'Save', 'Household name', 'Give the household a name.')
    expectNothingSent(fetchMock)
  })

  it('in a category', async () => {
    const { fetchMock, user } = open('/', owner)
    await tap(user, 'Edit list')

    await expectWrong(user, 'Add', 'New category', 'Give the category a name.')
    await fillRight(user, 'New category', 'Pets')
    await tap(user, 'Edit Kitchen')
    await fill(user, 'New name for Kitchen', '')
    await tap(user, 'Save')
    expect(screen.getByLabelText('New name for Kitchen')).toHaveFocus()
    expect(screen.getByLabelText('New name for Kitchen')).toHaveAccessibleDescription(
      'Give the category a name.',
    )
    expectNothingSent(fetchMock)
  })

  it('in a new chore and in a change of one', async () => {
    const { fetchMock, user } = open('/', owner)
    const points = 'Points must be a whole number from 0 to 100.'

    await tap(user, 'Add a chore')
    await expectWrong(user, 'Add chore', 'Name', 'Give the chore a name.')
    await fillRight(user, 'Name', 'Gym')
    await expectWrong(user, 'Add chore', 'Points', points)
    await fillRight(user, 'Points', '5')
    await user.click(screen.getByLabelText('Has a list to pick from'))
    await fill(user, 'Points 2', '6')
    await expectWrong(user, 'Add chore', 'Name 2', 'Each one on the list needs a name.')
    await fillRight(user, 'Name 2', 'Push')
    await fill(user, 'Points 2', '101')
    await expectWrong(user, 'Add chore', 'Points 2', points)
    await tap(user, 'Close')

    await tap(user, 'Edit list')
    await tap(user, 'Edit Dishes')
    await fill(user, 'Name', '')
    await expectWrong(user, 'Save', 'Name', 'Give the chore a name.')
    expectNothingSent(fetchMock)
  })

  it('keeps its words while it is still wrong', async () => {
    const { user } = open('/register', null)
    await fill(user, 'Your name', 'Alp')
    await fill(user, 'Email', 'alp')
    await expectWrong(user, 'Make an account', 'Email', 'That is not a valid email.')

    await user.type(screen.getByLabelText('Email'), '@test')

    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('That is not a valid email.')
  })

  it('that the API refused loses its words when it changes, not with another field', async () => {
    const taken = 'An account with this email exists already.'
    const { user } = open('/register', null, {
      'POST /api/auth/register': { status: 409, body: { error: taken } },
    })
    const password = 'Password (at least 8 characters)'
    await fill(user, 'Your name', 'Alp')
    await fill(user, 'Email', 'alp@test.com')
    await fill(user, password, 'test1234')
    await expectWrong(user, 'Make an account', 'Email', taken)

    await user.type(screen.getByLabelText(password), '5')
    expect(screen.getByText(taken)).toBeInTheDocument()

    await user.type(screen.getByLabelText('Email'), 'x')
    expect(screen.queryByText(taken)).not.toBeInTheDocument()
  })
})
