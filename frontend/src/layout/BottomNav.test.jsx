// The tab bar at the bottom: which tabs show, and which one is open.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, mockApi, renderApp } from '../test/helpers'

function setUp(user, path = '/') {
  markLogin()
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
  it('shows a member Chores, Points, History and People, with Chores open on the home page', async () => {
    setUp(alpInFlat)

    const bar = await tabBar()
    expectTabs(bar, ['Chores', 'Points', 'History', 'People'])
    expect(bar.getByRole('link', { name: 'Chores' })).toHaveAttribute('aria-current', 'page')
    expect(bar.getByRole('link', { name: 'Points' })).not.toHaveAttribute('aria-current')
  })

  it('shows an admin the same tabs, and moves the open tab on a tap', async () => {
    const user = setUp({ ...alpInFlat, role: 'admin' })

    const bar = await tabBar()
    expectTabs(bar, ['Chores', 'Points', 'History', 'People'])

    await user.click(bar.getByRole('link', { name: 'Points' }))
    expect(bar.getByRole('link', { name: 'Points' })).toHaveAttribute('aria-current', 'page')
    expect(bar.getByRole('link', { name: 'Chores' })).not.toHaveAttribute('aria-current')
  })

  it('has its fill under the open tab, also on a page under it that opens without a tap', async () => {
    setUp(alpInFlat, '/people/settings')

    await tabBar()
    const fill = document.querySelector('.tab-fill')
    expect(fill).toHaveStyle({ transform: 'translateX(300%)' })
  })

  it("names each page in the browser tab, and puts the focus on the new page's heading", async () => {
    const user = setUp(alpInFlat)

    // The page sets its title and focus in effects that run just after the heading is drawn, so
    // the test waits for them. Read at once, a slow CI runner saw the title of the test before.
    const chores = await screen.findByRole('heading', { name: 'Chores' })
    await waitFor(() => expect(document.title).toBe('Chores - ChoreLog'))
    // The first page keeps the browser's own start.
    expect(chores).not.toHaveFocus()

    await user.click((await tabBar()).getByRole('link', { name: 'People' }))
    const people = await screen.findByRole('heading', { name: 'People', level: 1 })
    await waitFor(() => expect(people).toHaveFocus())
    expect(document.title).toBe('People - ChoreLog')

    await user.click((await tabBar()).getByRole('link', { name: 'History' }))
    const stats = await screen.findByRole('heading', { name: 'History', level: 1 })
    await waitFor(() => expect(stats).toHaveFocus())
    expect(document.title).toBe('History - ChoreLog')
  })

  it('is not on the page to start or join a household', async () => {
    setUp({ ...alpInFlat, role: null, householdId: null, household: null }, '/start')

    expect(await screen.findByRole('button', { name: 'Log out' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument()
  })
})
