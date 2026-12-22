// The page for someone in no household: starting one, joining with a code or a link, and
// sharing the code of a new one. Through the whole app with a fake API.

import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getToken, saveToken } from '../api/request'
import { alp, alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

describe('household start page', () => {
  // Without a join link, the code field opens with a tap.
  async function openJoin(user) {
    await user.click(await screen.findByRole('button', { name: 'Join with a code' }))
    return screen.getByLabelText('Invite code')
  }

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

  it('leads with "Start a new household", and a tap switches to the code and back', async () => {
    saveToken('tok')
    mockApi({ 'GET /api/auth/me': { body: { user: alp } } })
    renderApp('/start')
    const user = userEvent.setup()

    expect(await screen.findByLabelText('Household name')).not.toHaveFocus()
    expect(screen.queryByLabelText('Invite code')).not.toBeInTheDocument()
    expect(
      screen.getByText('Every chore gives points. More work, more points: you decide together.'),
    ).toBeInTheDocument()

    expect(await openJoin(user)).toHaveFocus()
    expect(screen.queryByLabelText('Household name')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Start a new household' }))
    expect(screen.getByLabelText('Household name')).toHaveFocus()
  })

  it('leads with the named household for someone with a join link', async () => {
    saveToken('tok')
    mockApi({
      'GET /api/auth/me': { body: { user: alp } },
      'GET /api/group/invite/ABCD2345': { body: { household: { name: 'Flat 4B' } } },
    })
    renderApp('/start?code=ABCD2345')
    const user = userEvent.setup()

    expect(await screen.findByRole('heading', { name: 'Join Flat 4B' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start a new household' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Household name')).not.toBeInTheDocument()

    // Another code is for another household.
    await user.type(screen.getByLabelText('Invite code'), 'X')
    expect(screen.getByRole('heading', { name: 'Join with a code' })).toBeInTheDocument()
  })

  it('says it when the code of a join link has stopped working', async () => {
    saveToken('tok')
    mockApi({
      'GET /api/auth/me': { body: { user: alp } },
      'GET /api/group/invite/ABCD2345': {
        status: 404,
        body: { error: 'No household has this invite code.' },
      },
    })
    renderApp('/start?code=ABCD2345')

    expect(
      await screen.findByText('This invite has stopped working. Ask for a new one.'),
    ).toBeInTheDocument()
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

    await user.type(await openJoin(user), 'abcd2345')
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

    await user.type(await openJoin(user), 'ZZZZ9999')
    await user.click(screen.getByRole('button', { name: 'Join household' }))

    expect(await findMessage('alert', 'No household has this invite code.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Your household' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Join household' })).toHaveAttribute(
      'aria-disabled',
      'false',
    )
  })

  it('does not stay on "Joining…" when the join worked but the user did not load', async () => {
    saveToken('tok')
    const routes = { 'GET /api/auth/me': { body: { user: alp } } }
    routes['POST /api/group/join'] = () => {
      routes['GET /api/auth/me'] = {
        status: 503,
        body: { error: 'The database is not available.' },
      }
      return { body: { message: 'You have joined Flat 4B.', group: alpInFlat.group } }
    }
    mockApi(routes)
    renderApp('/start')
    const user = userEvent.setup()

    await user.type(await openJoin(user), 'ABCD2345')
    await user.click(screen.getByRole('button', { name: 'Join household' }))

    expect(await screen.findByRole('button', { name: 'Join household' })).toHaveAttribute(
      'aria-disabled',
      'false',
    )
  })

  // The first try worked, but its answer got lost: the API refuses the second one.
  it.each([
    ['join', 'Invite code', 'ABCD2345', 'Join household', '/api/group/join'],
    ['start', 'Household name', 'Flat 4B', 'Start household', '/api/group'],
  ])(
    'opens the household on a second try to %s it after a lost answer',
    async (form, label, text, button, url) => {
      saveToken('tok')
      const routes = { 'GET /api/auth/me': { body: { user: alp } } }
      mockApi(routes)
      renderApp('/start')
      const user = userEvent.setup()
      await screen.findByRole('heading', { level: 2, name: 'Start a new household' })
      if (form === 'join') {
        await openJoin(user)
      }
      routes[`POST ${url}`] = () => {
        routes['GET /api/auth/me'] = { body: { user: alpInFlat } }
        routes[`POST ${url}`] = { status: 400, body: { error: 'You are in a household.' } }
        throw new TypeError('Failed to fetch')
      }

      await user.type(screen.getByLabelText(label), text)
      await user.click(screen.getByRole('button', { name: button }))
      await findMessage('alert', "Can't reach ChoreLog.")
      await user.click(screen.getByRole('button', { name: button }))

      expect(await screen.findByRole('heading', { level: 1, name: 'Chores' })).toBeInTheDocument()
    },
  )

  it('trims a pasted code with spaces around it before it counts the 8 characters', async () => {
    saveToken('tok')
    const routes = {
      'GET /api/auth/me': { body: { user: alp } },
      'POST /api/group/join': {
        status: 404,
        body: { error: 'No household has this invite code.' },
      },
    }
    const fetchMock = mockApi(routes)
    renderApp('/start')
    const user = userEvent.setup()

    await user.click(await openJoin(user))
    await user.paste('  abcd2345 ')
    expect(screen.getByLabelText('Invite code')).toHaveValue('ABCD2345')
    await user.click(screen.getByRole('button', { name: 'Join household' }))

    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', '/api/group/join')).toEqual([
        { inviteCode: 'ABCD2345' },
      ]),
    )
  })

  it('fills the code from a join link, and joins only after a tap', async () => {
    saveToken('tok')
    const routes = { 'GET /api/auth/me': { body: { user: alp } } }
    routes['POST /api/group/join'] = () => {
      routes['GET /api/auth/me'] = { body: { user: alpInFlat } }
      return { body: { message: 'You have joined Flat 4B.', group: alpInFlat.group } }
    }
    const fetchMock = mockApi(routes)
    renderApp('/start?code=abcd2345')
    const user = userEvent.setup()

    expect(await screen.findByLabelText('Invite code')).toHaveValue('ABCD2345')
    expect(sentBodies(fetchMock, 'POST', '/api/group/join')).toEqual([])

    await user.click(screen.getByRole('button', { name: 'Join household' }))

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/group/join')).toEqual([{ inviteCode: 'ABCD2345' }])
  })

  it('puts markup from a join link in the field as text, and refuses it', async () => {
    saveToken('tok')
    const fetchMock = mockApi({ 'GET /api/auth/me': { body: { user: alp } } })
    renderApp(`/start?code=${encodeURIComponent('<img src=x>')}`)
    const user = userEvent.setup()

    const field = await screen.findByLabelText('Invite code')
    expect(field).toHaveValue('<IMG SRC=X>')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Join household' }))

    expect(field).toHaveAccessibleDescription('The code has 8 letters and digits.')
    expect(sentBodies(fetchMock, 'POST', '/api/group/join')).toEqual([])
  })

  it('keeps the code from a join link through a login', async () => {
    mockApi({
      'POST /api/auth/login': { body: { token: 'tok', user: { id: 1, username: 'Alp' } } },
      'GET /api/auth/me': { body: { user: alp } },
    })
    renderApp('/start?code=ABCD2345')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('link', { name: 'Log in' }))
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByText('You have an invite to a household')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.type(screen.getByLabelText('Password'), 'test1234')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByLabelText('Invite code')).toHaveValue('ABCD2345')
  })

  it('keeps the code from a join link through a new account', async () => {
    mockApi({
      'POST /api/auth/register': {
        status: 201,
        body: { token: 'tok', user: { id: 1, username: 'Alp' } },
      },
      'GET /api/auth/me': { body: { user: alp } },
      'GET /api/group/invite/ABCD2345': { body: { household: { name: 'Flat 4B' } } },
    })
    renderApp('/start?code=ABCD2345')
    const user = userEvent.setup()

    // Someone with an invite is most often new: the form is there at once.
    expect(await screen.findByRole('heading', { name: 'Make an account' })).toBeInTheDocument()
    expect(await screen.findByText('You are invited to Flat 4B')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Your name'), 'Alp')
    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.type(screen.getByLabelText('Password (at least 8 characters)'), 'test1234')
    await user.click(screen.getByRole('button', { name: 'Make an account' }))

    expect(await screen.findByLabelText('Invite code')).toHaveValue('ABCD2345')
  })

  it('tells a visitor when the invite has stopped working', async () => {
    mockApi({
      'GET /api/group/invite/ABCD2345': {
        status: 404,
        body: { error: 'No household has this invite code.' },
      },
    })
    renderApp('/start?code=ABCD2345')

    expect(await screen.findByText('This invite has stopped working')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Make an account' })).toBeInTheDocument()
  })

  it('shares the join link from the page of a new household', async () => {
    saveToken('tok')
    mockApi({
      'GET /api/auth/me': { body: { user: alp } },
      'POST /api/group': {
        status: 201,
        body: { group: { ...alpInFlat.group, inviteCode: 'K7MQ4XP2' } },
      },
    })
    renderApp('/start')
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Household name'), 'Flat 4B')
    await user.click(screen.getByRole('button', { name: 'Start household' }))
    await user.click(await screen.findByRole('button', { name: 'Copy the link' }))

    expect(await findMessage('status', 'Link copied')).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toBe(
      `${window.location.origin}/start?code=K7MQ4XP2`,
    )
  })

  it('sends someone in a household who opens a join link to the home page', async () => {
    saveToken('tok')
    mockApi({ 'GET /api/auth/me': { body: { user: alpInFlat } } })
    renderApp('/start?code=ABCD2345')

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })

  it('refuses a code that is not 8 characters, and marks the field', async () => {
    saveToken('tok')
    const fetchMock = mockApi({ 'GET /api/auth/me': { body: { user: alp } } })
    renderApp('/start')
    const user = userEvent.setup()

    const field = await openJoin(user)
    await user.type(field, 'ABCD23456')
    await user.click(screen.getByRole('button', { name: 'Join household' }))

    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription('The code has 8 letters and digits.')
    expect(sentBodies(fetchMock, 'POST', '/api/group/join')).toEqual([])
  })

  it('refuses a blank household name without calling the API', async () => {
    saveToken('tok')
    const fetchMock = mockApi({ 'GET /api/auth/me': { body: { user: alp } } })
    renderApp('/start')
    const user = userEvent.setup()

    const field = await screen.findByLabelText('Household name')
    await user.type(field, '   ')
    await user.click(screen.getByRole('button', { name: 'Start household' }))

    expect(await findMessage('alert', 'Give the household a name.')).toBeInTheDocument()
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription('Give the household a name.')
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

    // The form is gone, so the focus moves to the heading.
    expect(await screen.findByRole('heading', { name: 'Flat 4B is ready' })).toHaveFocus()
    expect(screen.getByText('K7MQ4XP2')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/group')).toEqual([
      {
        name: 'Flat 4B',
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        starterChores: true,
        petChores: false,
      },
    ])

    // The owner comes back from a chat app: the user loads again, and the
    // code stays on the screen.
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    await waitFor(() => expect(sentBodies(fetchMock, 'GET', '/api/auth/me')).toHaveLength(2))
    expect(screen.getByText('K7MQ4XP2')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Go to my household' }))

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })

  it('keeps the invite code when the household does not load on continue', async () => {
    saveToken('tok')
    const routes = { 'GET /api/auth/me': { body: { user: alp } } }
    routes['POST /api/group'] = () => {
      routes['GET /api/auth/me'] = () => {
        throw new TypeError('Failed to fetch')
      }
      return { status: 201, body: { group: { ...alpInFlat.group, inviteCode: 'K7MQ4XP2' } } }
    }
    mockApi(routes)
    renderApp('/start')
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Household name'), 'Flat 4B')
    await user.click(screen.getByRole('button', { name: 'Start household' }))
    await screen.findByRole('heading', { name: 'Flat 4B is ready' })
    await user.click(screen.getByRole('button', { name: 'Go to my household' }))

    expect(
      await findMessage('alert', 'Your household did not load. Try again.'),
    ).toBeInTheDocument()
    expect(screen.getByText('K7MQ4XP2')).toBeInTheDocument()
  })

  it('starts a household with chores for a pet with one more tap', async () => {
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
    const pet = screen.getByRole('checkbox', { name: 'We have a pet' })
    expect(pet).toHaveAccessibleDescription('Adds "Feed the pet" and "Walk the dog".')
    await user.click(pet)
    await user.click(screen.getByRole('button', { name: 'Start household' }))

    expect(await screen.findByRole('heading', { name: 'Flat 4B is ready' })).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/group')[0]).toMatchObject({
      starterChores: true,
      petChores: true,
    })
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

describe('delete account, in no household', () => {
  async function openDelete(deleteAnswer) {
    saveToken('tok')
    const fetchMock = mockApi({
      'GET /api/auth/me': { body: { user: alp } },
      'DELETE /api/auth/me': deleteAnswer,
    })
    renderApp('/start')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Delete account' }))
    return { fetchMock, user }
  }

  it('deletes it with the password, then logs out', async () => {
    const { fetchMock, user } = await openDelete({ status: 204, body: null })

    const field = screen.getByLabelText('Current password')
    expect(field).toHaveFocus()
    expect(field).toHaveAccessibleDescription(/^Your account closes for good\./)
    await user.type(field, 'my-pass-123')
    await user.click(screen.getByRole('button', { name: 'Delete my account' }))

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(getToken()).toBeNull()
    expect(sentBodies(fetchMock, 'DELETE', '/api/auth/me')).toEqual([
      { currentPassword: 'my-pass-123' },
    ])
  })

  it('says it when the password is wrong, and Cancel keeps the account', async () => {
    const { user } = await openDelete({
      status: 400,
      body: { error: 'Your current password is wrong.' },
    })

    await user.type(screen.getByLabelText('Current password'), 'not-mine-1')
    await user.click(screen.getByRole('button', { name: 'Delete my account' }))
    expect(await findMessage('alert', 'Your current password is wrong.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Delete account' })).toHaveFocus()
    expect(getToken()).toBe('tok')
  })

  it('is not there right after a start, when the user is in a household', async () => {
    saveToken('tok')
    mockApi({
      'GET /api/auth/me': { body: { user: alp } },
      'POST /api/group': {
        status: 201,
        body: { group: { ...alpInFlat.group, inviteCode: 'K7MQ4XP2' } },
      },
    })
    renderApp('/start')
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Household name'), 'Flat 4B')
    await user.click(screen.getByRole('button', { name: 'Start household' }))

    await screen.findByRole('heading', { name: 'Flat 4B is ready' })
    expect(screen.queryByRole('button', { name: 'Delete account' })).not.toBeInTheDocument()
  })
})
