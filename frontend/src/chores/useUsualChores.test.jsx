// "Your usual" belongs to one person in one home: after a move to another home, or the login of
// somebody else on the same phone, nothing of the old one shows. A kept trial: trial/trial.test.jsx.

import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, mockApi, renderApp } from '../test/helpers'

const chore = (id, name) => ({
  id,
  name,
  basePoints: 3,
  priority: 'low',
  hasOptions: false,
  requiresComment: false,
  category: null,
  options: [],
})
const flat = [chore(1, 'Dishes'), chore(2, 'Bins'), chore(3, 'Vacuum')]
const cabin = [chore(11, 'Chop wood'), chore(12, 'Sweep the porch')]

// Each chore twice, so all of them are usual.
const logsOf = (tasks, user) =>
  [...tasks, ...tasks].map((task, index) => ({
    id: index + 1,
    task,
    user: { id: user.id, username: user.username },
    quantity: 1,
    completedAt: new Date().toISOString(),
  }))

function openFlat() {
  markLogin()
  const routes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/tasks': { body: { tasks: flat } },
    'GET /api/completions?days=30': { body: { completions: logsOf(flat, alpInFlat) } },
  }
  mockApi(routes)
  renderApp('/')
  return routes
}

function moveTo(routes, user, logs) {
  routes['GET /api/auth/me'] = { body: { user } }
  routes['GET /api/tasks'] = { body: { tasks: cabin } }
  routes['GET /api/completions?days=30'] = { body: { completions: logs } }
}

const inCabin = (user) => ({ ...user, groupId: 4, group: { ...user.group, id: 4, name: 'Cabin' } })

async function expectOnlyCabin() {
  expect(await screen.findByRole('button', { name: 'Log Chop wood' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Your usual' })).not.toBeInTheDocument()
  for (const { name } of flat) {
    expect(screen.queryByText(name)).not.toBeInTheDocument()
  }
}

it('starts anew in another home, also while Chores stays open', async () => {
  const routes = openFlat()
  expect(await screen.findByRole('heading', { name: 'Your usual' })).toBeInTheDocument()

  moveTo(routes, inCabin(alpInFlat), [])
  await act(async () => document.dispatchEvent(new Event('visibilitychange')))

  await expectOnlyCabin()
  // The first log there is still to come: the logs of the old home do not count for the tip.
  expect(screen.queryByRole('heading', { name: 'Usual at home' })).not.toBeInTheDocument()
})

it('takes the logs of the new home when they come after a move', async () => {
  const routes = openFlat()
  await screen.findByRole('heading', { name: 'Your usual' })

  const moved = inCabin(alpInFlat)
  const mia = { id: 2, username: 'Mia' }
  moveTo(routes, moved, logsOf(cabin.slice(0, 1), mia))
  await act(async () => document.dispatchEvent(new Event('visibilitychange')))

  expect(await screen.findByRole('heading', { name: 'Usual at home' })).toBeInTheDocument()
  // On top and in the list.
  expect(screen.getAllByRole('button', { name: 'Log Chop wood' })).toHaveLength(2)
})

it('shows nothing of the last person to the next login on the phone', async () => {
  const routes = openFlat()
  const user = userEvent.setup()
  await screen.findByRole('heading', { name: 'Your usual' })
  await user.click(screen.getByRole('link', { name: 'People' }))
  await user.click(await screen.findByRole('button', { name: 'Log out' }))

  const mia = { ...inCabin(alpInFlat), id: 2, username: 'Mia', email: 'mia@test.com' }
  moveTo(routes, mia, [])
  routes['POST /api/auth/login'] = { body: { user: { id: 2, username: 'Mia' } } }
  await user.type(await screen.findByLabelText('Email'), 'mia@test.com')
  await user.type(screen.getByLabelText('Password'), 'test1234')
  await user.click(screen.getByRole('button', { name: 'Log in' }))

  await expectOnlyCabin()
})
