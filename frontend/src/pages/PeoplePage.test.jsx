// The People page: the ways to it, you on top, who sees what, the role changes with
// their confirm step, the invite sheet, leaving the household, and joining another one. Through the whole app with a fake API. The
// colors are in src/household/ColorPicker.test.jsx.

import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { markLogin } from '../auth/loginMark'
import {
  alp as alpAlone,
  alpInFlat,
  findMessage,
  mockApi,
  renderApp,
  sentBodies,
} from '../test/helpers'

const mia = { id: 2, username: 'Mia', role: 'owner' }
const sam = { id: 3, username: 'Sam', role: 'member' }
const kim = { id: 4, username: 'Kim', role: 'admin' }

// The phone's share menu. jsdom has none.
function stubShare(share) {
  const stub = vi.fn(share)
  Object.defineProperty(navigator, 'share', { configurable: true, value: stub })
  return stub
}

afterEach(() => {
  delete navigator.share
})

// role: Alp's role. members: everyone, Alp included.
function setUp({
  role = 'member',
  members,
  inviteCode = 'ABCD2345',
  timeZone = 'Europe/Oslo',
  path = '/people',
  trialEndsAt = null,
}) {
  const me = { ...alpInFlat, role, household: { ...alpInFlat.household, timeZone, trialEndsAt } }
  markLogin()
  const routes = {
    'GET /api/auth/me': { body: { user: me } },
    // The member actions. The page loads the people again after them.
    'DELETE /api/household/members/3': { body: {} },
    'PATCH /api/household/members/3/role': { body: {} },
    'POST /api/household/members/3/make-owner': { body: {} },
    'GET /api/household': {
      body: {
        household: {
          id: 3,
          name: 'Flat 4B',
          timeZone,
          inviteCode: role === 'member' ? null : inviteCode,
          members,
        },
      },
    },
  }
  const fetchMock = mockApi(routes)
  renderApp(path)
  return { routes, fetchMock, user: userEvent.setup() }
}

function loads(fetchMock, url) {
  return sentBodies(fetchMock, 'GET', url).length
}

// The person's row in the list of people.
function row(name) {
  const people = screen.getByRole('list', { name: 'At home' })
  return within(people).getByText(name).closest('li')
}

function manageButton(name) {
  return screen.getByRole('button', { name: `Manage ${name}` })
}

// Opens what the user may do with a person, and gives their row.
async function openActions(user, name) {
  await user.click(await screen.findByRole('button', { name: `Manage ${name}` }))
  expect(manageButton(name)).toHaveAttribute('aria-expanded', 'true')
  return within(row(name))
}

// Without the button with the name, and without the line that says what each does.
function actionNames(personRow) {
  const [, ...actions] = personRow.getAllByRole('button')
  return actions.map((button) => button.querySelector('span').firstChild.textContent)
}

// Opens the sheet behind the big button and gives its content.
async function openInvite(user) {
  await user.click(await screen.findByRole('button', { name: 'Invite someone' }))
  return within(screen.getByRole('dialog', { name: 'Invite someone' }))
}

describe('the way to People', () => {
  it('is its tab', async () => {
    const { user } = setUp({ members: [mia, sam], path: '/' })

    await user.click(await screen.findByRole('link', { name: 'People' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'People' })).toHaveFocus()
    expect(document.title).toBe('People - ChoreLog')
    const tabs = within(screen.getByRole('navigation', { name: 'Main' }))
    expect(tabs.getByRole('link', { name: 'People' })).toHaveAttribute('aria-current', 'page')
  })

  it.each([
    ['/household', 'People'],
    ['/profile', 'People'],
    ['/profile/settings', 'Settings'],
  ])('moves the old address %s to %s', async (path, name) => {
    setUp({ members: [mia, sam], path })

    expect(await screen.findByRole('heading', { level: 1, name })).toBeInTheDocument()
  })

  it('has a gear that opens the settings', async () => {
    const { user } = setUp({ members: [mia, sam] })

    await user.click(await screen.findByRole('link', { name: 'Settings' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Settings' })).toHaveFocus()
    expect(document.title).toBe('Settings - ChoreLog')
  })
})

describe('the People page', () => {
  it('shows a member who is at home with their role, you on top, and nothing they cannot do', async () => {
    setUp({ members: [mia, { id: 1, username: 'Alp', role: 'member' }, sam] })

    await screen.findByText('Sam')
    const you = within(screen.getByRole('region', { name: 'You' }))
    expect(you.getByRole('heading', { name: /^Alp/ })).toBeInTheDocument()
    expect(you.getByText('Member')).toBeInTheDocument()
    expect(you.getByText('A')).toHaveClass('bg-person-blue')
    expect(you.getByRole('group', { name: 'Your color' })).toBeInTheDocument()
    // You are not in the list again.
    const people = within(screen.getByRole('list', { name: 'At home' })).getAllByRole('listitem')
    expect(people.map((item) => item.textContent)).toEqual(['MMiaOwner', 'SSamMember'])
    expect(screen.queryByRole('button', { name: /^Manage/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Invite someone' })).not.toBeInTheDocument()
    expect(screen.getByText('To invite someone, ask Mia.')).toBeInTheDocument()
    // The points and the streaks are on Points.
    expect(within(screen.getByRole('main')).queryByText(/pts|in a row/)).not.toBeInTheDocument()
  })

  it.each(['member', 'owner'])('logs a person out at one tap (%s)', async (role) => {
    const { fetchMock, user } = setUp({ role, members: [sam] })

    const you = within(await screen.findByRole('region', { name: 'You' }))
    await user.click(you.getByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/auth/logout')).toHaveLength(1)
  })

  it('tells the owner how a member can add chores too, while there is a member', async () => {
    const owner = { id: 1, username: 'Alp', role: 'owner' }
    setUp({ role: 'owner', members: [owner, sam] })
    expect(
      await screen.findByText(
        'Only admins add and change chores. To make someone an admin, tap their name.',
      ),
    ).toBeInTheDocument()
  })

  it.each([
    ['an owner with only admins', { role: 'owner', members: [kim] }],
    ['an admin, who cannot change a role', { role: 'admin', members: [mia, sam] }],
    ['a trial', { role: 'owner', members: [sam], trialEndsAt: '2099-01-01T00:00:00.000Z' }],
  ])('says nothing about it to %s', async (_, home) => {
    setUp(home)
    await screen.findByRole('list', { name: 'At home' })
    expect(screen.queryByText(/^Only admins/)).not.toBeInTheDocument()
  })

  it('tells someone who is alone so, with the invite button', async () => {
    setUp({ role: 'owner', members: [{ id: 1, username: 'Alp', role: 'owner' }] })

    expect(await screen.findByText(/^Only you so far/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Invite someone' })).toBeInTheDocument()
  })

  it('keeps your name when the people do not load, and loads them on "Try again"', async () => {
    const { routes, user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }],
    })
    const works = routes['GET /api/household']
    routes['GET /api/household'] = {
      status: 503,
      body: { error: 'The database is not available.' },
    }

    expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /^Alp/ })).toBeInTheDocument()

    routes['GET /api/household'] = works
    // One reason, also for the colors, which nobody can pick now.
    expect(screen.getByRole('radio', { name: 'Pink' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Mia')).toBeInTheDocument()
  })

  it('lets an admin remove a member, not the owner or another admin', async () => {
    const { fetchMock, user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }, sam, kim],
    })

    await screen.findByText('Sam')
    expect(screen.getAllByRole('button', { name: /^Manage/ })).toHaveLength(1)

    const samRow = await openActions(user, 'Sam')
    expect(actionNames(samRow)).toEqual(['Remove'])
    await user.click(samRow.getByRole('button', { name: 'Remove' }))
    expect(
      samRow.getByText(/Remove Sam from the household\?.*The old invite link stops working\./),
    ).toBeInTheDocument()
    const householdLoads = loads(fetchMock, '/api/household')
    await user.click(samRow.getByRole('button', { name: 'Remove' }))

    await waitFor(() => expect(loads(fetchMock, '/api/household')).toBe(householdLoads + 1))
    expect(sentBodies(fetchMock, 'DELETE', '/api/household/members/3')).toHaveLength(1)
  })

  it('closes the person and loads the people again after a member is removed, and moves the focus to the heading of the list without a jump', async () => {
    const { fetchMock, user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }, sam],
    })
    const samRow = await openActions(user, 'Sam')
    const householdLoads = loads(fetchMock, '/api/household')
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')

    await user.click(samRow.getByRole('button', { name: 'Remove' }))
    await user.click(samRow.getByRole('button', { name: 'Remove' }))

    await waitFor(() => expect(loads(fetchMock, '/api/household')).toBe(householdLoads + 1))
    expect(manageButton('Sam')).toHaveAttribute('aria-expanded', 'false')
    const heading = screen.getByRole('heading', { level: 2, name: 'Flat 4B' })
    expect(heading).toHaveFocus()
    // jsdom does not scroll, so the test checks that the focus asks for no scroll.
    const headingCalls = focus.mock.calls.filter(
      (call, index) => focus.mock.contexts[index] === heading,
    )
    expect(headingCalls).toEqual([[{ preventScroll: true }]])
    expect(await findMessage('status', 'Removed Sam from the household.')).toBeInTheDocument()
  })

  it('gives the owner the role actions, makes an admin after the confirm step, and shows the new role', async () => {
    const { routes, fetchMock, user } = setUp({
      role: 'owner',
      members: [{ id: 1, username: 'Alp', role: 'owner' }, sam, kim],
    })

    const kimRow = await openActions(user, 'Kim')
    expect(actionNames(kimRow)).toEqual(['Make member', 'Make owner', 'Remove'])

    const samRow = await openActions(user, 'Sam')
    // Each says what it does before a tap.
    expect(samRow.getByRole('button', { name: 'Make admin' })).toHaveAccessibleDescription(
      'Can also change the chores and invite people.',
    )
    expect(samRow.getByRole('button', { name: 'Make owner' })).toHaveAccessibleDescription(
      'Takes your place. You become an admin.',
    )
    await user.click(samRow.getByRole('button', { name: 'Make admin' }))
    expect(samRow.getByText(/Make Sam an admin\?/)).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/household/members/3/role')).toHaveLength(0)
    const meLoads = loads(fetchMock, '/api/auth/me')
    const householdLoads = loads(fetchMock, '/api/household')
    routes['GET /api/household'].body.household.members = [
      { id: 1, username: 'Alp', role: 'owner' },
      { ...sam, role: 'admin' },
      kim,
    ]
    await user.click(samRow.getByRole('button', { name: 'Make admin' }))

    await waitFor(() => expect(loads(fetchMock, '/api/household')).toBe(householdLoads + 1))
    expect(sentBodies(fetchMock, 'PATCH', '/api/household/members/3/role')).toEqual([
      { role: 'admin' },
    ])
    await waitFor(() => expect(row('Sam')).toHaveTextContent('SamAdmin'))
    expect(await findMessage('status', 'Sam is an admin now.')).toBeInTheDocument()
    // Sam's role is not in Alp's user.
    expect(loads(fetchMock, '/api/auth/me')).toBe(meLoads)
  })

  it('opens one person at a time, and a second tap closes', async () => {
    const { user } = setUp({
      role: 'owner',
      members: [{ id: 1, username: 'Alp', role: 'owner' }, sam, kim],
    })
    const samRow = await openActions(user, 'Sam')
    await user.click(samRow.getByRole('button', { name: 'Remove' }))

    const kimRow = await openActions(user, 'Kim')
    expect(manageButton('Sam')).toHaveAttribute('aria-expanded', 'false')
    expect(actionNames(samRow)).toEqual([])
    expect(actionNames(kimRow)).toEqual(['Make member', 'Make owner', 'Remove'])

    await user.click(manageButton('Kim'))
    expect(manageButton('Kim')).toHaveAttribute('aria-expanded', 'false')
    expect(manageButton('Kim')).toHaveFocus()
    expect(actionNames(kimRow)).toEqual([])
    // The question about Sam did not wait.
    expect(actionNames(await openActions(user, 'Sam'))).toEqual([
      'Make admin',
      'Make owner',
      'Remove',
    ])
  })

  it('hands the household over, and loads the user again for the new role', async () => {
    const { fetchMock, user } = setUp({
      role: 'owner',
      members: [{ id: 1, username: 'Alp', role: 'owner' }, sam],
    })
    const samRow = await openActions(user, 'Sam')
    const meLoads = loads(fetchMock, '/api/auth/me')

    await user.click(samRow.getByRole('button', { name: 'Make owner' }))
    expect(samRow.getByText(/Hand the household to Sam\?/)).toBeInTheDocument()
    await user.click(samRow.getByRole('button', { name: 'Make owner' }))

    await waitFor(() => expect(loads(fetchMock, '/api/auth/me')).toBe(meLoads + 1))
    expect(sentBodies(fetchMock, 'POST', '/api/household/members/3/make-owner')).toHaveLength(1)
  })

  it('cancels a picked action without a request, back to the actions', async () => {
    const { fetchMock, user } = setUp({
      role: 'owner',
      members: [{ id: 1, username: 'Alp', role: 'owner' }, sam],
    })
    const samRow = await openActions(user, 'Sam')

    await user.click(samRow.getByRole('button', { name: 'Remove' }))
    await user.click(samRow.getByRole('button', { name: 'Cancel' }))

    expect(samRow.queryByText(/Remove Sam from the household\?/)).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/household/members/3')).toHaveLength(0)
    expect(samRow.getByRole('button', { name: 'Make admin' })).toHaveFocus()
  })

  it('takes a person who is gone already off the list, and says so', async () => {
    const { routes, user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }, sam],
    })
    routes['DELETE /api/household/members/3'] = () => {
      routes['GET /api/household'].body.household.members = [mia, { ...alpInFlat, role: 'admin' }]
      return { status: 404, body: { error: 'That person is not in your household.' } }
    }
    const samRow = await openActions(user, 'Sam')
    await user.click(samRow.getByRole('button', { name: 'Remove' }))
    await user.click(samRow.getByRole('button', { name: 'Remove' }))

    expect(await findMessage('status', 'That person is not in your household.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Sam')).not.toBeInTheDocument())
  })

  it('shows the new owner when the answer of the change got lost', async () => {
    const { routes, user } = setUp({
      role: 'owner',
      members: [{ id: 1, username: 'Alp', role: 'owner' }, sam],
    })
    routes['POST /api/household/members/3/make-owner'] = () => {
      routes['GET /api/household'].body.household.members = [
        { id: 1, username: 'Alp', role: 'admin' },
        { ...sam, role: 'owner' },
      ]
      routes['GET /api/auth/me'].body.user.role = 'admin'
      throw new TypeError('Failed to fetch')
    }
    const samRow = await openActions(user, 'Sam')
    await user.click(samRow.getByRole('button', { name: 'Make owner' }))
    await user.click(samRow.getByRole('button', { name: 'Make owner' }))

    expect(await findMessage('alert', "Can't reach ChoreLog.")).toBeInTheDocument()
    await waitFor(() => expect(row('Sam')).toHaveTextContent('Owner'))
    // Alp is an admin now, so he can't change the owner.
    expect(screen.queryByRole('button', { name: 'Manage Sam' })).not.toBeInTheDocument()
    // Nor is there anything left to confirm, only the reason of the error.
    expect(samRow.queryByRole('button')).not.toBeInTheDocument()
    expect(samRow.getByRole('alert')).toHaveTextContent("Can't reach ChoreLog.")
    // The button that had the focus is gone: the focus is by the list.
    expect(screen.getByRole('heading', { level: 2, name: 'Flat 4B' })).toHaveFocus()
  })

  it('says that a slow change worked, also after the person left the page', async () => {
    const { routes, user } = setUp({
      role: 'owner',
      members: [{ id: 1, username: 'Alp', role: 'owner' }, sam],
    })
    let answer
    routes['PATCH /api/household/members/3/role'] = () =>
      new Promise((resolve) => (answer = resolve))
    const samRow = await openActions(user, 'Sam')
    await user.click(samRow.getByRole('button', { name: 'Make admin' }))
    await user.click(samRow.getByRole('button', { name: 'Make admin' }))
    await user.click(screen.getByRole('link', { name: 'Points' }))
    await screen.findByRole('heading', { level: 1, name: 'Points' })
    // A tap on an empty spot.
    document.activeElement.blur()

    await act(async () => answer({ body: {} }))

    expect(await findMessage('status', 'Sam is an admin now.')).toBeInTheDocument()
    expect(screen.queryByText(/Could not make Sam/)).not.toBeInTheDocument()
  })

  it('leaves the next person open, with the focus, when a slow change of another one worked', async () => {
    const { routes, user } = setUp({
      role: 'owner',
      members: [{ id: 1, username: 'Alp', role: 'owner' }, sam, kim],
    })
    let answer
    routes['PATCH /api/household/members/3/role'] = () =>
      new Promise((resolve) => (answer = resolve))
    const samRow = await openActions(user, 'Sam')
    await user.click(samRow.getByRole('button', { name: 'Make admin' }))
    await user.click(samRow.getByRole('button', { name: 'Make admin' }))
    const kimRow = await openActions(user, 'Kim')

    await act(async () => answer({ body: {} }))

    expect(await findMessage('status', 'Sam is an admin now.')).toBeInTheDocument()
    expect(actionNames(kimRow)).toEqual(['Make member', 'Make owner', 'Remove'])
    expect(manageButton('Kim')).toHaveFocus()
  })

  it('says at the top that a slow change failed, when another person is open', async () => {
    const { routes, user } = setUp({
      role: 'owner',
      members: [{ id: 1, username: 'Alp', role: 'owner' }, sam, kim],
    })
    let answer
    routes['PATCH /api/household/members/3/role'] = () =>
      new Promise((resolve) => (answer = resolve))
    const samRow = await openActions(user, 'Sam')
    await user.click(samRow.getByRole('button', { name: 'Make admin' }))
    await user.click(samRow.getByRole('button', { name: 'Make admin' }))
    const kimRow = await openActions(user, 'Kim')

    await act(async () => answer({ status: 503, body: { error: 'The database is down.' } }))

    expect(
      await findMessage('alert', 'Could not make Sam an admin. The database is down.'),
    ).toBeInTheDocument()
    expect(kimRow.queryByText('The database is down.')).not.toBeInTheDocument()
  })

  it('says that the open person is gone when the answer of the removal got lost', async () => {
    const { routes, user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }, sam],
    })
    routes['DELETE /api/household/members/3'] = () => {
      routes['GET /api/household'].body.household.members = [mia, { ...alpInFlat, role: 'admin' }]
      throw new TypeError('Failed to fetch')
    }
    const samRow = await openActions(user, 'Sam')
    await user.click(samRow.getByRole('button', { name: 'Remove' }))
    await user.click(samRow.getByRole('button', { name: 'Remove' }))

    expect(await findMessage('status', 'Sam is not in the household any more.')).toBeInTheDocument()
    expect(screen.queryByText('Sam')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Flat 4B' })).toHaveFocus()
  })

  it('clears the error of an action on "Cancel"', async () => {
    const { routes, user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }, sam],
    })
    const failed = { status: 503, body: { error: 'The database is down.' } }
    routes['DELETE /api/household/members/3'] = failed
    routes['POST /api/household/invite-code'] = failed
    const samRow = await openActions(user, 'Sam')
    await user.click(samRow.getByRole('button', { name: 'Remove' }))
    await user.click(samRow.getByRole('button', { name: 'Remove' }))
    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()
    await user.click(samRow.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('The database is down.')).not.toBeInTheDocument()

    await openInvite(user)
    await user.click(screen.getByRole('button', { name: 'Make a new code' }))
    await user.click(screen.getByRole('button', { name: 'Make a new code' }))
    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('The database is down.')).not.toBeInTheDocument()
  })
})

describe('inviting someone', () => {
  it('makes a new invite code after the confirm step', async () => {
    const { routes, user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }],
    })
    routes['POST /api/household/invite-code'] = { body: { inviteCode: 'WXYZ6789' } }
    await openInvite(user)
    expect(screen.getByText('ABCD2345')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Make a new code' }))
    // The button that opened the question is gone: the focus is on the question.
    expect(screen.getByText(/The old one stops working at once/)).toHaveFocus()
    routes['GET /api/household'].body.household.inviteCode = 'WXYZ6789'
    await user.click(screen.getByRole('button', { name: 'Make a new code' }))

    expect(await screen.findByText('WXYZ6789')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Make a new code' })).toHaveFocus()
    expect(await findMessage('status', 'Made a new code.')).toBeInTheDocument()
  })

  it('shows the new code when the answer of the change got lost', async () => {
    const { routes, user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }],
    })
    routes['POST /api/household/invite-code'] = () => {
      routes['GET /api/household'].body.household.inviteCode = 'WXYZ6789'
      throw new TypeError('Failed to fetch')
    }
    await openInvite(user)
    await user.click(screen.getByRole('button', { name: 'Make a new code' }))
    await user.click(screen.getByRole('button', { name: 'Make a new code' }))

    expect(await findMessage('alert', "Can't reach ChoreLog.")).toBeInTheDocument()
    expect(await screen.findByText('WXYZ6789')).toBeInTheDocument()
  })

  it('copies the code with the copy button and says "Copied"', async () => {
    const { user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }],
    })

    await openInvite(user)
    await user.click(screen.getByRole('button', { name: 'Copy the code' }))

    expect(await navigator.clipboard.readText()).toBe('ABCD2345')
    expect(await findMessage('status', 'Copied')).toBeInTheDocument()
  })

  it('shares the join link with the phone share menu, and the new link after a new code', async () => {
    const share = stubShare(async () => {})
    const { routes, user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }],
    })
    routes['POST /api/household/invite-code'] = { body: { inviteCode: 'WXYZ6789' } }

    await openInvite(user)
    await user.click(screen.getByRole('button', { name: 'Share invite' }))
    expect(share).toHaveBeenLastCalledWith({
      title: 'Join us on ChoreLog',
      text: 'Join Flat 4B on ChoreLog with the code ABCD2345.',
      url: `${window.location.origin}/start?code=ABCD2345`,
    })

    await user.click(screen.getByRole('button', { name: 'Make a new code' }))
    routes['GET /api/household'].body.household.inviteCode = 'WXYZ6789'
    await user.click(screen.getByRole('button', { name: 'Make a new code' }))
    await screen.findByText('WXYZ6789')
    await user.click(screen.getByRole('button', { name: 'Share invite' }))

    expect(share).toHaveBeenLastCalledWith({
      title: 'Join us on ChoreLog',
      text: 'Join Flat 4B on ChoreLog with the code WXYZ6789.',
      url: `${window.location.origin}/start?code=WXYZ6789`,
    })
  })

  it('copies the join link where there is no share menu', async () => {
    const { user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }],
    })

    await openInvite(user)
    expect(screen.queryByRole('button', { name: 'Share invite' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Copy the link' }))

    expect(await navigator.clipboard.readText()).toBe(
      `${window.location.origin}/start?code=ABCD2345`,
    )
    expect(await findMessage('status', 'Link copied')).toBeInTheDocument()
  })

  it('copies nothing when the person closes the share menu', async () => {
    stubShare(async () => {
      throw new DOMException('Share canceled', 'AbortError')
    })
    const { user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }],
    })
    await navigator.clipboard.writeText('something else')

    await openInvite(user)
    await user.click(screen.getByRole('button', { name: 'Share invite' }))

    expect(await navigator.clipboard.readText()).toBe('something else')
    expect(screen.queryByText('Link copied')).not.toBeInTheDocument()
  })

  it('copies the link when the share menu fails, and says so when copying fails too', async () => {
    stubShare(async () => {
      throw new DOMException('Not allowed', 'NotAllowedError')
    })
    const { user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }],
    })
    await openInvite(user)
    const shareButton = screen.getByRole('button', { name: 'Share invite' })

    await user.click(shareButton)
    expect(await findMessage('status', 'Link copied')).toBeInTheDocument()

    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('No clipboard'))
    await user.click(shareButton)
    expect(
      await findMessage('status', "Can't share or copy here. Send the code instead."),
    ).toBeInTheDocument()
  })
})

describe('a role that someone else changed', () => {
  it('shows at once to a new admin, who reads it once', async () => {
    const { routes, user } = setUp({ members: [mia, { id: 1, username: 'Alp', role: 'member' }] })
    await screen.findByText('To invite someone, ask Mia.')
    routes['GET /api/household'].body.household.members = [
      mia,
      { id: 1, username: 'Alp', role: 'admin' },
    ]
    routes['GET /api/auth/me'] = { body: { user: { ...alpInFlat, role: 'admin' } } }

    await user.click(screen.getByRole('link', { name: 'People' }))

    expect(await findMessage('status', 'You are an admin now.')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Invite someone' })).toBeInTheDocument()
    const you = within(screen.getByRole('region', { name: 'You' }))
    expect(you.getByText('Admin')).toBeInTheDocument()
  })

  it('shows on the next page they open', async () => {
    const { routes, user } = setUp({ members: [mia, { id: 1, username: 'Alp', role: 'member' }] })
    await screen.findByText('To invite someone, ask Mia.')
    routes['GET /api/auth/me'] = { body: { user: { ...alpInFlat, role: 'admin' } } }

    await user.click(screen.getByRole('link', { name: 'Points' }))

    expect(await findMessage('status', 'You are an admin now.')).toBeInTheDocument()
  })

  it('never tells someone to ask themselves', async () => {
    const { routes } = setUp({ members: [mia, { id: 1, username: 'Alp', role: 'admin' }] })
    // The role does not load again.
    await screen.findByRole('heading', { level: 1, name: 'People' })
    routes['GET /api/auth/me'] = { status: 503, body: { error: 'The database is down.' } }

    expect(await screen.findByText('To invite someone, ask Mia.')).toBeInTheDocument()
  })
})

describe('leaving the household', () => {
  const alp = { id: 1, username: 'Alp', role: 'member' }

  it('tells an owner with others in the household to hand it over first', async () => {
    setUp({ role: 'owner', members: [{ ...alp, role: 'owner' }, sam] })

    expect(
      await screen.findByText(
        /^To leave or to join another household, make someone else the owner first/,
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Leave household' })).not.toBeInTheDocument()
  })

  it('tells the last one that the household is deleted for good, and then deletes it', async () => {
    const { routes, fetchMock, user } = setUp({
      role: 'owner',
      members: [{ ...alp, role: 'owner' }],
    })
    routes['POST /api/household/leave'] = { body: { message: 'You have left the household.' } }

    await user.click(await screen.findByRole('button', { name: 'Leave household' }))

    expect(
      screen.getByText(
        /^Leave Flat 4B\? You are the last one here, so Flat 4B is deleted for good, with all its chores, logs and notes/,
      ),
    ).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/household/leave')).toEqual([])
    routes['GET /api/auth/me'] = { body: { user: alpAlone } }
    await user.click(screen.getByRole('button', { name: 'Leave and delete it' }))

    expect(
      await screen.findByRole('heading', { name: 'Your household' }),
    ).toHaveAccessibleDescription('You left Flat 4B.')
    expect(sentBodies(fetchMock, 'POST', '/api/household/leave')).toEqual([
      { deletesHousehold: true },
    ])
  })

  it('a member who just became the last one reads the other question before anything is deleted', async () => {
    const { routes, fetchMock, user } = setUp({ members: [mia, alp] })
    await user.click(await screen.findByRole('button', { name: 'Leave household' }))
    const last = { ...alp, role: 'owner' }
    routes['POST /api/household/leave'] = {
      status: 409,
      body: { error: 'You are the last one in Flat 4B now. Nothing is deleted yet.' },
    }
    routes['GET /api/household'] = {
      body: { household: { ...alpInFlat.household, members: [last] } },
    }
    routes['GET /api/auth/me'] = { body: { user: { ...alpInFlat, role: 'owner' } } }

    await user.click(screen.getByRole('button', { name: 'Leave household' }))

    expect(await findMessage('alert', 'Nothing is deleted yet.')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Leave and delete it' })).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/household/leave')).toEqual([
      { deletesHousehold: false },
    ])
  })

  it('clears the error of a failed leave on "Cancel", and gives the focus back', async () => {
    const { routes, user } = setUp({ members: [mia, alp] })
    routes['POST /api/household/leave'] = { status: 503, body: { error: 'The database is down.' } }
    await user.click(await screen.findByRole('button', { name: 'Leave household' }))
    await user.click(screen.getByRole('button', { name: 'Leave household' }))
    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByText('The database is down.')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Leave household' })).toHaveFocus()
  })

  it('leaves after the confirm step and goes to the start page', async () => {
    const { routes, user } = setUp({ members: [mia, alp] })
    routes['POST /api/household/leave'] = { body: { message: 'You have left the household.' } }

    await user.click(await screen.findByRole('button', { name: 'Leave household' }))
    expect(screen.getByText(/Leave Flat 4B\?/)).toHaveFocus()
    routes['GET /api/auth/me'] = { body: { user: alpAlone } }
    await user.click(screen.getByRole('button', { name: 'Leave household' }))

    expect(await screen.findByRole('heading', { name: 'Your household' })).toBeInTheDocument()
    // They know it: they did it themselves.
    expect(screen.queryByText(/any more/)).not.toBeInTheDocument()
  })
})

describe('joining another household', () => {
  const alp = { id: 1, username: 'Alp', role: 'member' }
  const JOIN = '/api/household/join'
  const beachHouse = { body: { household: { name: 'Beach House', isMine: false } } }
  const inBeachHouse = {
    ...alpInFlat,
    householdId: 9,
    household: { ...alpInFlat.household, id: 9, name: 'Beach House' },
  }

  // Opens the field, types the code and goes on.
  async function sendCode(user, code) {
    await user.click(await screen.findByRole('button', { name: 'Join another household' }))
    expect(screen.getByLabelText('Invite code')).toHaveFocus()
    await user.type(screen.getByLabelText('Invite code'), code)
    await user.click(screen.getByRole('button', { name: 'Next' }))
  }

  it('asks with both names, then opens Chores of the new one', async () => {
    const { routes, fetchMock, user } = setUp({ members: [mia, alp] })
    routes['GET /api/household/invite/ABCD2345'] = beachHouse
    routes['POST /api/household/join'] = () => {
      routes['GET /api/auth/me'] = { body: { user: inBeachHouse } }
      return {
        body: { message: 'You have joined Beach House.', household: inBeachHouse.household },
      }
    }

    await sendCode(user, 'abcd-2345')

    expect(
      await screen.findByText(
        'Leave Flat 4B and join Beach House? Your logs stay, but you leave the points list.',
      ),
    ).toHaveFocus()
    expect(sentBodies(fetchMock, 'POST', JOIN)).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Leave and join' }))

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
    expect(await findMessage('status', 'You joined Beach House.')).toBeInTheDocument()
    // They know it: they did it themselves.
    expect(screen.queryByText(/any more/)).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', JOIN)).toEqual([
      { inviteCode: 'ABCD2345', leavesHousehold: true, deletesHousehold: false },
    ])
  })

  it('tells the last one that the old one is deleted for good', async () => {
    const { routes, fetchMock, user } = setUp({
      role: 'owner',
      members: [{ ...alp, role: 'owner' }],
    })
    routes['GET /api/household/invite/WXYZ6789'] = beachHouse
    routes['POST /api/household/join'] = { status: 503, body: { error: 'The database is down.' } }

    await sendCode(user, 'WXYZ6789')

    expect(
      await screen.findByText(
        /^Leave Flat 4B and join Beach House\? You are the last one here, so Flat 4B is deleted for good/,
      ),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Leave and join' }))

    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', JOIN)).toEqual([
      { inviteCode: 'WXYZ6789', leavesHousehold: true, deletesHousehold: true },
    ])
  })

  it('sees that it worked when only the answer got lost', async () => {
    const { routes, user } = setUp({ members: [mia, alp] })
    routes['GET /api/household/invite/ABCD2345'] = beachHouse
    routes['POST /api/household/join'] = () => {
      routes['GET /api/auth/me'] = { body: { user: inBeachHouse } }
      throw new TypeError('Failed to fetch')
    }

    await sendCode(user, 'ABCD2345')
    await user.click(await screen.findByRole('button', { name: 'Leave and join' }))

    expect(await findMessage('status', 'You joined Beach House.')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })

  it('says at the field that a code is too short, wrong, or of this household', async () => {
    const { routes, fetchMock, user } = setUp({ members: [mia, alp] })
    routes['GET /api/household/invite/ZZZZ9999'] = {
      status: 404,
      body: { error: 'No household has this invite code.' },
    }
    routes['GET /api/household/invite/ABCD2345'] = {
      body: { household: { name: 'Flat 4B', isMine: true } },
    }
    const code = () => screen.getByLabelText('Invite code')
    const tryCode = async (text) => {
      await user.clear(code())
      await user.type(code(), text)
      await user.click(screen.getByRole('button', { name: 'Next' }))
    }

    await sendCode(user, 'ABC')
    expect(code()).toHaveAccessibleDescription('The code has 8 letters and digits.')
    await tryCode('ZZZZ9999')
    await waitFor(() =>
      expect(code()).toHaveAccessibleDescription('No household has this invite code.'),
    )
    await tryCode('ABCD2345')
    await waitFor(() =>
      expect(code()).toHaveAccessibleDescription('You are in Flat 4B already. This is its code.'),
    )
    expect(sentBodies(fetchMock, 'POST', JOIN)).toEqual([])
  })

  it('closes on "Cancel", gives the focus back and forgets the code', async () => {
    const { routes, user } = setUp({ members: [mia, alp] })
    routes['GET /api/household/invite/ABCD2345'] = beachHouse
    await sendCode(user, 'ABCD2345')
    await screen.findByText(/^Leave Flat 4B and join Beach House/)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    const row = screen.getByRole('button', { name: 'Join another household' })
    expect(row).toHaveFocus()
    await user.click(row)
    expect(screen.getByLabelText('Invite code')).toHaveValue('')
  })

  it('keeps the code of an invite until an owner has handed the household over', async () => {
    const { routes, user } = setUp({
      role: 'owner',
      members: [{ ...alp, role: 'owner' }, sam],
      path: '/people?code=WXYZ6789',
    })
    const actions = await openActions(user, 'Sam')
    expect(screen.queryByLabelText('Invite code')).not.toBeInTheDocument()
    routes['GET /api/auth/me'] = { body: { user: { ...alpInFlat, role: 'admin' } } }
    routes['GET /api/household'].body.household.members = [
      { ...alp, role: 'admin' },
      { ...sam, role: 'owner' },
    ]

    await user.click(actions.getByRole('button', { name: /^Make owner/ }))
    await user.click(screen.getByRole('button', { name: 'Make owner' }))

    expect(await screen.findByLabelText('Invite code')).toHaveValue('WXYZ6789')
  })

  it('is not there in a trial', async () => {
    const trialEndsAt = new Date(Date.now() + 60 * 60 * 1000).toISOString()
    setUp({ members: [mia, alp], trialEndsAt })

    expect(await screen.findByRole('list', { name: 'At home' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Join another household' })).not.toBeInTheDocument()
  })
})
