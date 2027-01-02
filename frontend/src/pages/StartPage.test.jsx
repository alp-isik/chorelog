// The page for someone in no household: starting one, joining with a code or a link, and
// sharing the code of a new one. Through the whole app with a fake API.

import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getLogin, markLogin } from '../auth/loginMark'
import {
  alp,
  alpInFlat,
  findMessage,
  goBack,
  mockApi,
  renderApp,
  sentBodies,
} from '../test/helpers'

// The answer to a start.
const started = {
  status: 201,
  body: { household: { ...alpInFlat.household, inviteCode: 'K7MQ4XP2' } },
}

// The app with a user in no household. routes: more fake answers, or others.
function setUp({ path = '/start', isLoggedIn = true, routes: extra = {} } = {}) {
  if (isLoggedIn) {
    markLogin()
  }
  const routes = { 'GET /api/auth/me': { body: { user: alp } }, ...extra }
  const fetchMock = mockApi(routes)
  renderApp(path)
  return { routes, fetchMock, user: userEvent.setup() }
}

// Without a join link, each form opens with a tap.
async function openJoin(user) {
  await user.click(await screen.findByRole('button', { name: 'Join with a code' }))
  return screen.getByLabelText('Invite code')
}

async function openStart(user) {
  await user.click(await screen.findByRole('button', { name: 'Start a new household' }))
  return screen.getByLabelText('Household name')
}

// The rooms come right after a start.
async function skipRooms(user) {
  await user.click(await screen.findByRole('button', { name: 'Skip for now' }))
}

describe('household start page', () => {
  it('sends a user without a household from home to the start page', async () => {
    setUp({ path: '/' })

    expect(await screen.findByRole('heading', { name: 'Your household' })).toBeInTheDocument()
  })

  it('sends a user in a household away from the start page', async () => {
    setUp({ routes: { 'GET /api/auth/me': { body: { user: alpInFlat } } } })

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })

  it('shows both ways first, and a tap opens the form of one and switches to the other', async () => {
    const { user } = setUp()

    expect(await screen.findByRole('button', { name: 'Join with a code' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()

    expect(await openStart(user)).toHaveFocus()
    expect(
      screen.getByText('Every chore gives points. More work, more points: you decide together.'),
    ).toBeInTheDocument()

    expect(await openJoin(user)).toHaveFocus()
    expect(screen.queryByLabelText('Household name')).not.toBeInTheDocument()
  })

  it('leads with the named household for someone with a join link', async () => {
    const { user } = setUp({
      path: '/start?code=ABCD2345',
      routes: {
        'GET /api/household/invite/ABCD2345': { body: { household: { name: 'Flat 4B' } } },
      },
    })

    expect(await screen.findByRole('heading', { name: 'Join Flat 4B' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start a new household' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Household name')).not.toBeInTheDocument()

    // Another code is for another household.
    await user.type(screen.getByLabelText('Invite code'), 'X')
    expect(screen.getByRole('heading', { name: 'Join with a code' })).toBeInTheDocument()
  })

  it('says it when the code of a join link has stopped working', async () => {
    setUp({
      path: '/start?code=ABCD2345',
      routes: {
        'GET /api/household/invite/ABCD2345': {
          status: 404,
          body: { error: 'No household has this invite code.' },
        },
      },
    })

    expect(
      await screen.findByText('This invite has stopped working. Ask for a new one.'),
    ).toBeInTheDocument()
  })

  it('takes a code in small letters with a dash, and opens the household', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/household/join'] = () => {
      routes['GET /api/auth/me'] = { body: { user: alpInFlat } }
      return { body: { message: 'You have joined Flat 4B.', household: alpInFlat.household } }
    }

    await user.type(await openJoin(user), 'abcd-2345')
    await user.click(screen.getByRole('button', { name: 'Join household' }))

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
    expect(await findMessage('status', 'You joined Flat 4B.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/household/join')).toEqual([
      { inviteCode: 'ABCD2345' },
    ])
  })

  it('shows the error for a wrong code and stays on the page', async () => {
    const { user } = setUp({
      routes: {
        'POST /api/household/join': {
          status: 404,
          body: { error: 'No household has this invite code.' },
        },
      },
    })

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
    const { routes, user } = setUp()
    routes['POST /api/household/join'] = () => {
      routes['GET /api/auth/me'] = {
        status: 503,
        body: { error: 'The database is not available.' },
      }
      return { body: { message: 'You have joined Flat 4B.', household: alpInFlat.household } }
    }

    await user.type(await openJoin(user), 'ABCD2345')
    await user.click(screen.getByRole('button', { name: 'Join household' }))

    expect(await screen.findByRole('button', { name: 'Join household' })).toHaveAttribute(
      'aria-disabled',
      'false',
    )
  })

  // The first try worked, but its answer got lost: the API refuses the second one.
  it.each([
    ['join', 'Invite code', 'ABCD2345', 'Join household', '/api/household/join'],
    ['start', 'Household name', 'Flat 4B', 'Start household', '/api/household'],
  ])(
    'opens the household on a second try to %s it after a lost answer',
    async (form, label, text, button, url) => {
      const { routes, user } = setUp()
      await (form === 'join' ? openJoin(user) : openStart(user))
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
    const { fetchMock, user } = setUp({
      routes: {
        'POST /api/household/join': {
          status: 404,
          body: { error: 'No household has this invite code.' },
        },
      },
    })

    await user.click(await openJoin(user))
    await user.paste('  abcd2345 ')
    expect(screen.getByLabelText('Invite code')).toHaveValue('ABCD2345')
    await user.click(screen.getByRole('button', { name: 'Join household' }))

    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', '/api/household/join')).toEqual([
        { inviteCode: 'ABCD2345' },
      ]),
    )
  })

  it('fills the code from a join link, and joins only after a tap', async () => {
    const { routes, fetchMock, user } = setUp({ path: '/start?code=abcd2345' })
    routes['POST /api/household/join'] = () => {
      routes['GET /api/auth/me'] = { body: { user: alpInFlat } }
      return { body: { message: 'You have joined Flat 4B.', household: alpInFlat.household } }
    }

    expect(await screen.findByLabelText('Invite code')).toHaveValue('ABCD2345')
    expect(sentBodies(fetchMock, 'POST', '/api/household/join')).toEqual([])

    await user.click(screen.getByRole('button', { name: 'Join household' }))

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
    expect(await findMessage('status', 'You joined Flat 4B.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/household/join')).toEqual([
      { inviteCode: 'ABCD2345' },
    ])
  })

  it('puts markup from a join link in the field as text, and refuses it', async () => {
    const { fetchMock, user } = setUp({ path: `/start?code=${encodeURIComponent('<img src=x>')}` })

    const field = await screen.findByLabelText('Invite code')
    expect(field).toHaveValue('<IMGSRC=X>')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Join household' }))

    expect(field).toHaveAccessibleDescription('The code has 8 letters and digits.')
    expect(sentBodies(fetchMock, 'POST', '/api/household/join')).toEqual([])
  })

  it('keeps the code from a join link through a login', async () => {
    const { user } = setUp({
      path: '/start?code=ABCD2345',
      isLoggedIn: false,
      routes: {
        'POST /api/auth/login': { body: { user: { id: 1, username: 'Alp' } } },
      },
    })

    await user.click(await screen.findByRole('link', { name: 'Log in' }))
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByText('You have an invite to a household')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.type(screen.getByLabelText('Password'), 'test1234')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByLabelText('Invite code')).toHaveValue('ABCD2345')
  })

  it('keeps the code from a join link through a new account', async () => {
    const { user } = setUp({
      path: '/start?code=ABCD2345',
      isLoggedIn: false,
      routes: {
        'POST /api/auth/register': {
          status: 201,
          body: { user: { id: 1, username: 'Alp' } },
        },
        'GET /api/household/invite/ABCD2345': { body: { household: { name: 'Flat 4B' } } },
      },
    })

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
    setUp({
      path: '/start?code=ABCD2345',
      isLoggedIn: false,
      routes: {
        'GET /api/household/invite/ABCD2345': {
          status: 404,
          body: { error: 'No household has this invite code.' },
        },
      },
    })

    expect(await screen.findByText('This invite has stopped working')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Make an account' })).toBeInTheDocument()
  })

  it('shares the join link from the page of a new household', async () => {
    const { user } = setUp({ routes: { 'POST /api/household': started } })

    await user.type(await openStart(user), 'Flat 4B')
    await user.click(screen.getByRole('button', { name: 'Start household' }))
    await skipRooms(user)
    await user.click(await screen.findByRole('button', { name: 'Copy the link' }))

    expect(await findMessage('status', 'Link copied')).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toBe(
      `${window.location.origin}/start?code=K7MQ4XP2`,
    )
  })

  it('refuses a code that is not 8 characters, and marks the field', async () => {
    const { fetchMock, user } = setUp()

    const field = await openJoin(user)
    await user.type(field, 'ABCD23456')
    await user.click(screen.getByRole('button', { name: 'Join household' }))

    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription('The code has 8 letters and digits.')
    expect(sentBodies(fetchMock, 'POST', '/api/household/join')).toEqual([])
  })

  it('refuses a blank household name without calling the API', async () => {
    const { fetchMock, user } = setUp()

    const field = await openStart(user)
    await user.type(field, '   ')
    await user.click(screen.getByRole('button', { name: 'Start household' }))

    expect(await findMessage('alert', 'Give the household a name.')).toBeInTheDocument()
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription('Give the household a name.')
    expect(sentBodies(fetchMock, 'POST', '/api/household')).toEqual([])
  })

  it('starts a household, asks for its rooms, shows the invite code, then opens the household', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/household'] = () => {
      routes['GET /api/auth/me'] = { body: { user: { ...alpInFlat, role: 'owner' } } }
      return started
    }

    await user.type(await openStart(user), '  Flat 4B ')
    await user.click(screen.getByRole('button', { name: 'Start household' }))

    // The form is gone, so the focus moves to the heading.
    expect(await screen.findByRole('heading', { name: 'Which rooms do you have?' })).toHaveFocus()
    await skipRooms(user)
    expect(sentBodies(fetchMock, 'PUT', '/api/rooms')).toEqual([])
    expect(await screen.findByRole('heading', { name: 'Flat 4B is ready' })).toHaveFocus()
    expect(screen.getByText('K7MQ4XP2')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/household')).toEqual([
      {
        name: 'Flat 4B',
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        starterChores: true,
        pets: [],
      },
    ])

    // The owner comes back from a chat app: the user loads again, and the
    // code stays on the screen.
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    await waitFor(() => expect(sentBodies(fetchMock, 'GET', '/api/auth/me')).toHaveLength(3))
    expect(screen.getByText('K7MQ4XP2')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Go to my household' }))

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })

  it('keeps the invite code when the household does not load on continue', async () => {
    const { routes, user } = setUp()
    routes['POST /api/household'] = () => {
      routes['GET /api/auth/me'] = () => {
        throw new TypeError('Failed to fetch')
      }
      return started
    }

    await user.type(await openStart(user), 'Flat 4B')
    await user.click(screen.getByRole('button', { name: 'Start household' }))
    await skipRooms(user)
    await screen.findByRole('heading', { name: 'Flat 4B is ready' })
    await user.click(screen.getByRole('button', { name: 'Go to my household' }))

    expect(
      await findMessage('alert', 'Your household did not load. Try again.'),
    ).toBeInTheDocument()
    expect(screen.getByText('K7MQ4XP2')).toBeInTheDocument()
  })

  it('starts a household with the chores of the pets that were tapped', async () => {
    const { fetchMock, user } = setUp({ routes: { 'POST /api/household': started } })

    await user.type(await openStart(user), 'Flat 4B')
    expect(screen.getByRole('group', { name: 'Do you have pets?' })).toHaveAccessibleDescription(
      'Each adds "Feed the pet". A cat adds "Clean the litter box", a dog "Walk the dog".',
    )
    for (const pet of ['Dog', 'Cat', 'Dog']) {
      await user.click(screen.getByRole('checkbox', { name: pet }))
    }
    await user.click(screen.getByRole('button', { name: 'Start household' }))

    await screen.findByRole('heading', { name: 'Which rooms do you have?' })
    expect(sentBodies(fetchMock, 'POST', '/api/household')[0]).toMatchObject({
      starterChores: true,
      pets: ['cat'],
    })
  })

  it('starts a household with no chores when the tick box is cleared', async () => {
    const { fetchMock, user } = setUp({ routes: { 'POST /api/household': started } })

    await user.type(await openStart(user), 'Flat 4B')
    await user.click(screen.getByRole('checkbox', { name: 'Start with common chores' }))
    await user.click(screen.getByRole('button', { name: 'Start household' }))

    await screen.findByRole('heading', { name: 'Which rooms do you have?' })
    expect(sentBodies(fetchMock, 'POST', '/api/household')[0].starterChores).toBe(false)
  })
})

describe('Back in the setup', () => {
  const START = 'Start a new household'

  it('goes from a form to the two ways, and not out of the app', async () => {
    const { user } = setUp()
    const field = await openStart(user)
    expect(field).toHaveFocus()

    goBack()

    expect(await screen.findByRole('button', { name: START })).toBeInTheDocument()
    expect(field).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Your household' })).toHaveFocus()
  })

  it('goes from the other form to the first one, also after an invite link', async () => {
    const { user } = setUp({ path: '/start?code=ABCD2345' })
    await screen.findByLabelText('Invite code')
    await user.click(screen.getByRole('button', { name: START }))
    expect(screen.getByLabelText('Household name')).toHaveFocus()

    goBack()

    expect(await screen.findByLabelText('Invite code')).toHaveValue('ABCD2345')
  })

  it('goes from the rooms to the household, which is made', async () => {
    const { routes, user } = setUp()
    routes['POST /api/household'] = () => {
      routes['GET /api/auth/me'] = { body: { user: alpInFlat } }
      return started
    }
    await user.type(await openStart(user), 'Flat 4B')
    await user.click(screen.getByRole('button', { name: 'Start household' }))
    await screen.findByRole('heading', { name: 'Which rooms do you have?' })

    goBack()

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })
})

describe('the rooms of a new household', () => {
  async function openRooms(routes) {
    const page = setUp({ routes: { 'POST /api/household': started, ...routes } })
    await page.user.type(await openStart(page.user), 'Flat 4B')
    await page.user.click(screen.getByRole('button', { name: 'Start household' }))
    await screen.findByRole('heading', { name: 'Which rooms do you have?' })
    return page
  }

  it('has the usual five picked, and saves them in one request', async () => {
    const { fetchMock, user } = await openRooms({
      'PUT /api/rooms': { body: { floors: [], rooms: [] } },
    })

    await user.click(screen.getByRole('button', { name: 'Save rooms' }))

    expect(await screen.findByRole('heading', { name: 'Flat 4B is ready' })).toHaveFocus()
    expect(sentBodies(fetchMock, 'PUT', '/api/rooms')).toEqual([
      {
        rooms: [
          { name: 'Kitchen', kind: 'kitchen' },
          { name: 'Living room', kind: 'living-room' },
          { name: 'Bedroom', kind: 'bedroom' },
          { name: 'Bathroom', kind: 'bathroom' },
          { name: 'Hallway', kind: 'hallway' },
        ],
      },
    ])
  })

  it('keeps what was picked when the save fails, and the second try works', async () => {
    const { routes, fetchMock, user } = await openRooms({
      'PUT /api/rooms': () => {
        throw new TypeError('Failed to fetch')
      },
    })
    await user.click(screen.getByRole('checkbox', { name: 'Office' }))

    await user.click(screen.getByRole('button', { name: 'Save rooms' }))
    expect(await findMessage('alert', "Can't reach ChoreLog.")).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Office' })).toBeChecked()

    routes['PUT /api/rooms'] = { body: { floors: [], rooms: [] } }
    await user.click(screen.getByRole('button', { name: 'Save rooms' }))
    expect(await screen.findByRole('heading', { name: 'Flat 4B is ready' })).toBeInTheDocument()
    const [first, second] = sentBodies(fetchMock, 'PUT', '/api/rooms')
    expect(second).toEqual(first)
  })

  it('refuses to save no rooms, and the way on is to skip', async () => {
    const { fetchMock, user } = await openRooms()
    for (const name of ['Kitchen', 'Living room', 'Bedroom', 'Bathroom', 'Hallway']) {
      await user.click(screen.getByRole('checkbox', { name }))
    }

    await user.click(screen.getByRole('button', { name: 'Save rooms' }))

    expect(await findMessage('alert', 'Tap at least one room.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PUT', '/api/rooms')).toEqual([])
    await skipRooms(user)
    expect(await screen.findByRole('heading', { name: 'Flat 4B is ready' })).toBeInTheDocument()
  })
})

describe('the ways out, in no household', () => {
  it('has "Log out" in words right over "Delete account", and not in the header', async () => {
    setUp()

    const logOut = await screen.findByRole('button', { name: 'Log out' })
    expect(logOut).toHaveTextContent('Log out')
    expect(screen.getByRole('banner')).not.toContainElement(logOut)
    const buttons = screen.getAllByRole('button')
    expect(buttons.slice(-2)).toEqual([
      logOut,
      screen.getByRole('button', { name: 'Delete account' }),
    ])
  })
})

describe('delete account, in no household', () => {
  async function openDelete(deleteAnswer) {
    const { fetchMock, user } = setUp({ routes: { 'DELETE /api/auth/me': deleteAnswer } })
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

    expect(await screen.findByRole('heading', { name: 'Log in' })).toHaveAccessibleDescription(
      'Your account is deleted.',
    )
    expect(screen.queryByText('Welcome back.')).not.toBeInTheDocument()
    expect(getLogin()).toBeNull()
    expect(sentBodies(fetchMock, 'DELETE', '/api/auth/me')).toEqual([
      { currentPassword: 'my-pass-123', deletesHousehold: false },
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
    expect(getLogin()).not.toBeNull()
  })

  it('is not there right after a start, when the user is in a household', async () => {
    const { user } = setUp({ routes: { 'POST /api/household': started } })
    await user.type(await openStart(user), 'Flat 4B')
    await user.click(screen.getByRole('button', { name: 'Start household' }))

    await skipRooms(user)
    await screen.findByRole('heading', { name: 'Flat 4B is ready' })
    expect(screen.queryByRole('button', { name: 'Delete account' })).not.toBeInTheDocument()
  })
})
