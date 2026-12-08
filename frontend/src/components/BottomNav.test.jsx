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

function tabNames(bar) {
  return bar.getAllByRole('link').map((link) => link.textContent)
}

describe('tab bar', () => {
  it('shows a member Chores, Points and Household, with Chores open on the home page', async () => {
    setUp(alpInFlat)

    const bar = await tabBar()
    expect(tabNames(bar)).toEqual(['Chores', 'Points', 'Household'])
    expect(bar.getByRole('link', { name: 'Chores' })).toHaveAttribute('aria-current', 'page')
    expect(bar.getByRole('link', { name: 'Points' })).not.toHaveAttribute('aria-current')
  })

  it('shows an admin Manage too, and moves the open tab on a tap', async () => {
    const user = setUp({ ...alpInFlat, role: 'admin' })

    const bar = await tabBar()
    expect(tabNames(bar)).toEqual(['Chores', 'Points', 'Manage', 'Household'])

    await user.click(bar.getByRole('link', { name: 'Manage' }))
    expect(await screen.findByRole('heading', { name: 'Manage' })).toBeInTheDocument()
    expect(bar.getByRole('link', { name: 'Manage' })).toHaveAttribute('aria-current', 'page')
    expect(bar.getByRole('link', { name: 'Chores' })).not.toHaveAttribute('aria-current')
  })

  it('is not on the page to start or join a household', async () => {
    setUp({ ...alpInFlat, role: null, groupId: null, group: null }, '/start')

    expect(await screen.findByRole('button', { name: 'Log out' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument()
  })
})
