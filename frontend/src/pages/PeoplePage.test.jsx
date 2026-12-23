// The People page: the ways to it, you on top, who sees what, the role changes with
// their confirm step, and the invite samRow. Through the whole app with a fake API. The
// colors are in src/household/ColorPicker.test.jsx, leaving in SettingsPage.test.jsx.

import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { saveToken } from '../api/request'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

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
}) {
  const me = { ...alpInFlat, role, group: { ...alpInFlat.group, timeZone } }
  saveToken('tok')
  const routes = {
    'GET /api/auth/me': { body: { user: me } },
    // The member actions. The page loads the people again after them.
    'DELETE /api/group/members/3': { body: {} },
    'PATCH /api/group/members/3/role': { body: {} },
    'POST /api/group/members/3/make-owner': { body: {} },
    'GET /api/group': {
      body: {
        group: {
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

// Without the button with the name.
function actionNames(personRow) {
  const [, ...actions] = personRow.getAllByRole('button')
  return actions.map((button) => button.textContent)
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
    const works = routes['GET /api/group']
    routes['GET /api/group'] = { status: 503, body: { error: 'The database is not available.' } }

    expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /^Alp/ })).toBeInTheDocument()

    routes['GET /api/group'] = works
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
    const groupLoads = loads(fetchMock, '/api/group')
    await user.click(samRow.getByRole('button', { name: 'Remove' }))

    await waitFor(() => expect(loads(fetchMock, '/api/group')).toBe(groupLoads + 1))
    expect(sentBodies(fetchMock, 'DELETE', '/api/group/members/3')).toHaveLength(1)
  })

  it('closes the person and loads the people again after a member is removed, and moves the focus to the heading of the list without a jump', async () => {
    const { fetchMock, user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }, sam],
    })
    const samRow = await openActions(user, 'Sam')
    const groupLoads = loads(fetchMock, '/api/group')
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')

    await user.click(samRow.getByRole('button', { name: 'Remove' }))
    await user.click(samRow.getByRole('button', { name: 'Remove' }))

    await waitFor(() => expect(loads(fetchMock, '/api/group')).toBe(groupLoads + 1))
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
    await user.click(samRow.getByRole('button', { name: 'Make admin' }))
    expect(samRow.getByText(/Make Sam an admin\?/)).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/group/members/3/role')).toHaveLength(0)
    const meLoads = loads(fetchMock, '/api/auth/me')
    const groupLoads = loads(fetchMock, '/api/group')
    routes['GET /api/group'].body.group.members = [
      { id: 1, username: 'Alp', role: 'owner' },
      { ...sam, role: 'admin' },
      kim,
    ]
    await user.click(samRow.getByRole('button', { name: 'Make admin' }))

    await waitFor(() => expect(loads(fetchMock, '/api/group')).toBe(groupLoads + 1))
    expect(sentBodies(fetchMock, 'PATCH', '/api/group/members/3/role')).toEqual([{ role: 'admin' }])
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
    expect(sentBodies(fetchMock, 'POST', '/api/group/members/3/make-owner')).toHaveLength(1)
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
    expect(sentBodies(fetchMock, 'DELETE', '/api/group/members/3')).toHaveLength(0)
    expect(samRow.getByRole('button', { name: 'Make admin' })).toHaveFocus()
  })

  it('takes a person who is gone already off the list, and says so', async () => {
    const { routes, user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }, sam],
    })
    routes['DELETE /api/group/members/3'] = () => {
      routes['GET /api/group'].body.group.members = [mia, { ...alpInFlat, role: 'admin' }]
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
    routes['POST /api/group/members/3/make-owner'] = () => {
      routes['GET /api/group'].body.group.members = [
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
    routes['PATCH /api/group/members/3/role'] = () => new Promise((resolve) => (answer = resolve))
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
    routes['PATCH /api/group/members/3/role'] = () => new Promise((resolve) => (answer = resolve))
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
    routes['PATCH /api/group/members/3/role'] = () => new Promise((resolve) => (answer = resolve))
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
    routes['DELETE /api/group/members/3'] = () => {
      routes['GET /api/group'].body.group.members = [mia, { ...alpInFlat, role: 'admin' }]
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
    routes['DELETE /api/group/members/3'] = failed
    routes['POST /api/group/invite-code'] = failed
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
    routes['POST /api/group/invite-code'] = { body: { inviteCode: 'WXYZ6789' } }
    await openInvite(user)
    expect(screen.getByText('ABCD2345')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Make a new code' }))
    // The button that opened the question is gone: the focus is on the question.
    expect(screen.getByText(/The old one stops working at once/)).toHaveFocus()
    routes['GET /api/group'].body.group.inviteCode = 'WXYZ6789'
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
    routes['POST /api/group/invite-code'] = () => {
      routes['GET /api/group'].body.group.inviteCode = 'WXYZ6789'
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
    routes['POST /api/group/invite-code'] = { body: { inviteCode: 'WXYZ6789' } }

    await openInvite(user)
    await user.click(screen.getByRole('button', { name: 'Share invite' }))
    expect(share).toHaveBeenLastCalledWith({
      title: 'Join us on ChoreLog',
      text: 'Join Flat 4B on ChoreLog with the code ABCD2345.',
      url: `${window.location.origin}/start?code=ABCD2345`,
    })

    await user.click(screen.getByRole('button', { name: 'Make a new code' }))
    routes['GET /api/group'].body.group.inviteCode = 'WXYZ6789'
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
