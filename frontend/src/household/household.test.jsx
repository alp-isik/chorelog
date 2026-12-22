// The Household page: the way to it, who sees what, the role changes with their
// confirm step, the invite code, editing and leaving. Through the whole app with
// a fake API. The points are in src/pages/PointsPage.test.jsx.

import { screen, waitFor, within } from '@testing-library/react'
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
  path = '/household',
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
  const people = screen.getByRole('list', { name: 'People' })
  return within(people).getByText(name).closest('li')
}

// Opens the sheet of a person and gives its content.
async function openActions(user, name) {
  await user.click(await screen.findByRole('button', { name: `Actions for ${name}` }))
  return within(screen.getByRole('dialog', { name }))
}

function buttonNames(sheet) {
  return sheet.getAllByRole('button').map((button) => button.textContent || button.title)
}

describe('the way to the Household page', () => {
  it('is the household name on Chores, and the arrow goes back there. The Chores tab stays open', async () => {
    const { user } = setUp({ members: [mia, sam], path: '/' })

    await user.click(await screen.findByRole('link', { name: 'Flat 4B' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Flat 4B' })).toHaveFocus()
    expect(document.title).toBe('Flat 4B - Household - ChoreLog')
    const tabs = within(screen.getByRole('navigation', { name: 'Main' }))
    expect(tabs.getByRole('link', { name: 'Chores' })).toHaveAttribute('aria-current', 'page')

    await user.click(screen.getByRole('link', { name: 'Back to Chores' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Chores' })).toBeInTheDocument()
  })
})

describe('household page: name and time zone, people, invite code', () => {
  it('shows a member the people and their roles, with no points, no code and no actions', async () => {
    setUp({ members: [mia, { id: 1, username: 'Alp', role: 'member' }, sam] })

    expect(await screen.findByRole('heading', { level: 1, name: 'Flat 4B' })).toBeInTheDocument()
    await screen.findByText('Sam')
    expect(screen.getByText(/resets Monday, Oslo time$/)).toBeInTheDocument()
    expect(row('Mia')).toHaveTextContent('Owner')
    expect(row('Alp')).toHaveTextContent('Alp (you)Member')
    expect(within(screen.getByRole('main')).queryByText(/pts/)).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Invite code' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Copy the code' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Share invite' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Actions for/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit household' })).not.toBeInTheDocument()
  })

  it('keeps the name when the people do not load, and loads them on "Try again"', async () => {
    const { routes, user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }],
    })
    const works = routes['GET /api/group']
    routes['GET /api/group'] = { status: 503, body: { error: 'The database is not available.' } }

    expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Flat 4B' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Invite code' })).not.toBeInTheDocument()

    routes['GET /api/group'] = works
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Mia')).toBeInTheDocument()
    expect(screen.getByText('ABCD2345')).toBeInTheDocument()
  })

  it('lets an admin remove a member, not the owner or another admin', async () => {
    const { fetchMock, user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }, sam, kim],
    })

    expect(await screen.findByText('ABCD2345')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /Actions for/ })).toHaveLength(1)

    const sheet = await openActions(user, 'Sam')
    expect(buttonNames(sheet)).toEqual(['Close', 'Remove'])
    await user.click(sheet.getByRole('button', { name: 'Remove' }))
    expect(sheet.getByText(/Remove Sam from the household\?/)).toBeInTheDocument()
    const groupLoads = loads(fetchMock, '/api/group')
    await user.click(sheet.getByRole('button', { name: 'Remove' }))

    await waitFor(() => expect(loads(fetchMock, '/api/group')).toBe(groupLoads + 1))
    expect(sentBodies(fetchMock, 'DELETE', '/api/group/members/3')).toHaveLength(1)
  })

  it('closes the sheet and loads the people again after a member is removed, and moves the focus to the People heading without a jump', async () => {
    const { fetchMock, user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }, sam],
    })
    const sheet = await openActions(user, 'Sam')
    const groupLoads = loads(fetchMock, '/api/group')
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')

    await user.click(sheet.getByRole('button', { name: 'Remove' }))
    await user.click(sheet.getByRole('button', { name: 'Remove' }))

    await waitFor(() => expect(loads(fetchMock, '/api/group')).toBe(groupLoads + 1))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const heading = screen.getByRole('heading', { level: 2, name: 'People' })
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

    const kimSheet = await openActions(user, 'Kim')
    expect(buttonNames(kimSheet)).toEqual(['Close', 'Make member', 'Make owner', 'Remove'])
    await user.click(kimSheet.getByRole('button', { name: 'Close' }))
    expect(screen.getByRole('button', { name: 'Actions for Kim' })).toHaveFocus()

    const sheet = await openActions(user, 'Sam')
    await user.click(sheet.getByRole('button', { name: 'Make admin' }))
    expect(sheet.getByText(/Make Sam an admin\?/)).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/group/members/3/role')).toHaveLength(0)
    const meLoads = loads(fetchMock, '/api/auth/me')
    const groupLoads = loads(fetchMock, '/api/group')
    routes['GET /api/group'].body.group.members = [
      { id: 1, username: 'Alp', role: 'owner' },
      { ...sam, role: 'admin' },
      kim,
    ]
    await user.click(sheet.getByRole('button', { name: 'Make admin' }))

    await waitFor(() => expect(loads(fetchMock, '/api/group')).toBe(groupLoads + 1))
    expect(sentBodies(fetchMock, 'PATCH', '/api/group/members/3/role')).toEqual([{ role: 'admin' }])
    await waitFor(() => expect(row('Sam')).toHaveTextContent('SamAdmin'))
    expect(await findMessage('status', 'Sam is an admin now.')).toBeInTheDocument()
    // Sam's role is not in Alp's user.
    expect(loads(fetchMock, '/api/auth/me')).toBe(meLoads)
  })

  it('hands the household over, and loads the user again for the new role', async () => {
    const { fetchMock, user } = setUp({
      role: 'owner',
      members: [{ id: 1, username: 'Alp', role: 'owner' }, sam],
    })
    const sheet = await openActions(user, 'Sam')
    const meLoads = loads(fetchMock, '/api/auth/me')

    await user.click(sheet.getByRole('button', { name: 'Make owner' }))
    expect(sheet.getByText(/Hand the household to Sam\?/)).toBeInTheDocument()
    await user.click(sheet.getByRole('button', { name: 'Make owner' }))

    await waitFor(() => expect(loads(fetchMock, '/api/auth/me')).toBe(meLoads + 1))
    expect(sentBodies(fetchMock, 'POST', '/api/group/members/3/make-owner')).toHaveLength(1)
  })

  it('cancels a picked action without a request, back to the actions', async () => {
    const { fetchMock, user } = setUp({
      role: 'owner',
      members: [{ id: 1, username: 'Alp', role: 'owner' }, sam],
    })
    const sheet = await openActions(user, 'Sam')

    await user.click(sheet.getByRole('button', { name: 'Remove' }))
    await user.click(sheet.getByRole('button', { name: 'Cancel' }))

    expect(sheet.queryByText(/Remove Sam from the household\?/)).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/group/members/3')).toHaveLength(0)
    expect(sheet.getByRole('button', { name: 'Make admin' })).toHaveFocus()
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
    const sheet = await openActions(user, 'Sam')
    await user.click(sheet.getByRole('button', { name: 'Remove' }))
    await user.click(sheet.getByRole('button', { name: 'Remove' }))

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
    const sheet = await openActions(user, 'Sam')
    await user.click(sheet.getByRole('button', { name: 'Make owner' }))
    await user.click(sheet.getByRole('button', { name: 'Make owner' }))

    expect(await findMessage('alert', "Can't reach ChoreLog.")).toBeInTheDocument()
    await waitFor(() => expect(row('Sam')).toHaveTextContent('Owner'))
    // Alp is an admin now, so he can't change the owner.
    expect(screen.queryByRole('button', { name: 'Actions for Sam' })).not.toBeInTheDocument()

    // The button that opened the sheet is gone: the focus is by the list.
    await user.click(sheet.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'People' })).toHaveFocus()
  })

  it('clears the error of an action on "Cancel"', async () => {
    const { routes, user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }, sam],
    })
    const failed = { status: 503, body: { error: 'The database is down.' } }
    routes['DELETE /api/group/members/3'] = failed
    routes['POST /api/group/invite-code'] = failed
    const sheet = await openActions(user, 'Sam')
    await user.click(sheet.getByRole('button', { name: 'Remove' }))
    await user.click(sheet.getByRole('button', { name: 'Remove' }))
    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()
    await user.click(sheet.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('The database is down.')).not.toBeInTheDocument()
    await user.click(sheet.getByRole('button', { name: 'Close' }))

    await user.click(screen.getByRole('button', { name: 'Make a new code' }))
    await user.click(screen.getByRole('button', { name: 'Make a new code' }))
    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('The database is down.')).not.toBeInTheDocument()
  })

  it('makes a new invite code after the confirm step', async () => {
    const { routes, user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }],
    })
    routes['POST /api/group/invite-code'] = { body: { inviteCode: 'WXYZ6789' } }
    await screen.findByText('ABCD2345')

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
    await user.click(await screen.findByRole('button', { name: 'Make a new code' }))
    await user.click(screen.getByRole('button', { name: 'Make a new code' }))

    expect(await findMessage('alert', "Can't reach ChoreLog.")).toBeInTheDocument()
    expect(await screen.findByText('WXYZ6789')).toBeInTheDocument()
  })

  it('copies the code with the copy button and says "Copied"', async () => {
    const { user } = setUp({
      role: 'admin',
      members: [mia, { id: 1, username: 'Alp', role: 'admin' }],
    })

    await user.click(await screen.findByRole('button', { name: 'Copy the code' }))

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

    await user.click(await screen.findByRole('button', { name: 'Share invite' }))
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

    await user.click(await screen.findByRole('button', { name: 'Share invite' }))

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

    await user.click(await screen.findByRole('button', { name: 'Share invite' }))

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
    const shareButton = await screen.findByRole('button', { name: 'Share invite' })

    await user.click(shareButton)
    expect(await findMessage('status', 'Link copied')).toBeInTheDocument()

    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('No clipboard'))
    await user.click(shareButton)
    expect(
      await findMessage('status', "Can't share or copy here. Send the code instead."),
    ).toBeInTheDocument()
  })

  it('saves a new name and time zone, and loads the user again', async () => {
    const { routes, fetchMock, user } = setUp({
      role: 'owner',
      timeZone: 'UTC',
      members: [{ id: 1, username: 'Alp', role: 'owner' }],
    })
    routes['PATCH /api/group'] = {
      body: { group: { id: 3, name: 'Home', timeZone: 'Asia/Tokyo' } },
    }
    await screen.findByText(/resets Monday, UTC time$/)

    await user.click(screen.getByRole('button', { name: 'Edit household' }))
    const zone = screen.getByRole('combobox', { name: /Time zone/ })
    expect(zone).toHaveValue('UTC')
    await user.clear(screen.getByRole('textbox', { name: 'Household name' }))
    await user.type(screen.getByRole('textbox', { name: 'Household name' }), '  Home ')
    await user.selectOptions(zone, 'Asia/Tokyo')
    const meLoads = loads(fetchMock, '/api/auth/me')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(loads(fetchMock, '/api/auth/me')).toBe(meLoads + 1))
    expect(sentBodies(fetchMock, 'PATCH', '/api/group')).toEqual([
      { name: 'Home', timeZone: 'Asia/Tokyo' },
    ])
    expect(await findMessage('status', 'Saved Home.')).toBeInTheDocument()
    // The form is gone: the focus is back on the pencil that opened it.
    expect(screen.getByRole('button', { name: 'Edit household' })).toHaveFocus()
  })

  it('sends only the name when only the name is new', async () => {
    const { routes, fetchMock, user } = setUp({
      role: 'owner',
      members: [{ id: 1, username: 'Alp', role: 'owner' }],
    })
    routes['PATCH /api/group'] = {
      body: { group: { id: 3, name: 'Home', timeZone: 'Europe/Oslo' } },
    }
    await user.click(await screen.findByRole('button', { name: 'Edit household' }))
    await user.clear(screen.getByRole('textbox', { name: 'Household name' }))
    await user.type(screen.getByRole('textbox', { name: 'Household name' }), 'Home')
    const meLoads = loads(fetchMock, '/api/auth/me')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(loads(fetchMock, '/api/auth/me')).toBe(meLoads + 1))
    expect(sentBodies(fetchMock, 'PATCH', '/api/group')).toEqual([{ name: 'Home' }])
  })
})

describe('leaving the household', () => {
  it("doesn't let an owner leave while others are in the household", async () => {
    setUp({
      role: 'owner',
      members: [{ id: 1, username: 'Alp', role: 'owner' }, sam],
    })

    expect(await screen.findByText(/make someone else the owner first/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Leave household' })).not.toBeInTheDocument()
  })

  it('warns the last one that the household closes', async () => {
    const { user } = setUp({
      role: 'owner',
      members: [{ id: 1, username: 'Alp', role: 'owner' }],
    })

    await user.click(await screen.findByRole('button', { name: 'Leave household' }))

    expect(screen.getByText(/You are the last one here/)).toBeInTheDocument()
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
  })
})
