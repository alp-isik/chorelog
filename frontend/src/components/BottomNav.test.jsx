// The tab bar at the bottom: which tabs show, and which one is open.

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { saveToken } from '../api'
import { alpInFlat, mockApi, renderApp } from '../test/helpers'

function setUp(user, path = '/') {
  saveToken('tok')
  mockApi({
    'GET /api/auth/me': { body: { user } },
    'GET /api/tasks/archived': { body: { tasks: [] } },
    'GET /api/categories': { body: { categories: [] } },
  })
  renderApp(path)
  return userEvent.setup()
}

async function tabBar() {
  return within(await screen.findByRole('navigation', { name: 'Main' }))
}

// The tabs show icons only, so this checks the tabs by their names, in order.
function expectTabs(bar, names) {
  expect(bar.getAllByRole('link')).toEqual(names.map((name) => bar.getByRole('link', { name })))
}

describe('tab bar', () => {
  it('shows a member Chores, Household and Profile, with Chores open on the home page', async () => {
    setUp(alpInFlat)

    const bar = await tabBar()
    expectTabs(bar, ['Chores', 'Household', 'Profile'])
    expect(bar.getByRole('link', { name: 'Chores' })).toHaveAttribute('aria-current', 'page')
    expect(bar.getByRole('link', { name: 'Household' })).not.toHaveAttribute('aria-current')
  })

  it('shows an admin Manage too, and moves the open tab on a tap', async () => {
    const user = setUp({ ...alpInFlat, role: 'admin' })

    const bar = await tabBar()
    expectTabs(bar, ['Chores', 'Household', 'Manage', 'Profile'])

    await user.click(bar.getByRole('link', { name: 'Manage' }))
    expect(await screen.findByRole('heading', { name: 'Manage' })).toBeInTheDocument()
    expect(bar.getByRole('link', { name: 'Manage' })).toHaveAttribute('aria-current', 'page')
    expect(bar.getByRole('link', { name: 'Chores' })).not.toHaveAttribute('aria-current')
  })

  it("names each page in the browser tab, and puts the focus on the new page's heading", async () => {
    const user = setUp(alpInFlat)

    const chores = await screen.findByRole('heading', { name: 'Chores' })
    expect(document.title).toBe('Chores - ChoreSync')
    // The first page keeps the browser's own start.
    expect(chores).not.toHaveFocus()

    await user.click((await tabBar()).getByRole('link', { name: 'Profile' }))
    expect(await screen.findByRole('heading', { name: 'Alp', level: 1 })).toHaveFocus()
    expect(document.title).toBe('Profile - ChoreSync')
  })

  it('is not on the page to start or join a household', async () => {
    setUp({ ...alpInFlat, role: null, groupId: null, group: null }, '/start')

    expect(await screen.findByRole('button', { name: 'Log out' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument()
  })
})
