// The tab bar at the bottom: which tabs show, and which one is open.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { saveToken } from '../api'
import { alpInFlat, mockApi, renderApp } from '../test/helpers'

function setUp(user, path = '/') {
  saveToken('tok')
  mockApi({
    'GET /api/auth/me': { body: { user } },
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
  it('shows a member Chores, Stats, Household and Profile, with Chores open on the home page', async () => {
    setUp(alpInFlat)

    const bar = await tabBar()
    expectTabs(bar, ['Chores', 'Stats', 'Household', 'Profile'])
    expect(bar.getByRole('link', { name: 'Chores' })).toHaveAttribute('aria-current', 'page')
    expect(bar.getByRole('link', { name: 'Household' })).not.toHaveAttribute('aria-current')
  })

  it('shows an admin the same tabs, and moves the open tab on a tap', async () => {
    const user = setUp({ ...alpInFlat, role: 'admin' })

    const bar = await tabBar()
    expectTabs(bar, ['Chores', 'Stats', 'Household', 'Profile'])

    await user.click(bar.getByRole('link', { name: 'Household' }))
    expect(bar.getByRole('link', { name: 'Household' })).toHaveAttribute('aria-current', 'page')
    expect(bar.getByRole('link', { name: 'Chores' })).not.toHaveAttribute('aria-current')
  })

  it("names each page in the browser tab, and puts the focus on the new page's heading", async () => {
    const user = setUp(alpInFlat)

    // The page sets its title and focus in effects that run just after the heading is drawn, so
    // the test waits for them. Read at once, a slow CI runner saw the title of the test before.
    const chores = await screen.findByRole('heading', { name: 'Chores' })
    await waitFor(() => expect(document.title).toBe('Chores - ChoreLog'))
    // The first page keeps the browser's own start.
    expect(chores).not.toHaveFocus()

    await user.click((await tabBar()).getByRole('link', { name: 'Profile' }))
    const profile = await screen.findByRole('heading', { name: 'Alp', level: 1 })
    await waitFor(() => expect(profile).toHaveFocus())
    expect(document.title).toBe('Profile - ChoreLog')

    await user.click((await tabBar()).getByRole('link', { name: 'Stats' }))
    const stats = await screen.findByRole('heading', { name: 'Stats', level: 1 })
    await waitFor(() => expect(stats).toHaveFocus())
    expect(document.title).toBe('Stats - ChoreLog')
  })

  it('is not on the page to start or join a household', async () => {
    setUp({ ...alpInFlat, role: null, groupId: null, group: null }, '/start')

    expect(await screen.findByRole('button', { name: 'Log out' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument()
  })
})
