// The red words about a lost connection go away when they are not true any more. Through the
// whole app with a fake API.

import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, mockApi, renderApp } from '../test/helpers'

const LOST = /^Can't reach ChoreLog/

function makeChore(id, name) {
  return {
    id,
    name,
    basePoints: 2,
    priority: 'low',
    hasOptions: false,
    requiresComment: false,
    category: null,
    options: [],
  }
}

const offline = () => {
  throw new TypeError('Failed to fetch')
}
const logged = (task) => ({
  status: 201,
  body: {
    completion: {
      id: 99,
      task,
      option: null,
      pointsEarned: 2,
      completedAt: new Date().toISOString(),
    },
  },
})
const dishes = makeChore(10, 'Dishes')
const vacuum = makeChore(12, 'Vacuum')

async function openChores(logDishes) {
  markLogin()
  mockApi({
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/tasks': { body: { tasks: [dishes, vacuum] } },
    'POST /api/tasks/10/complete': logDishes,
    'POST /api/tasks/12/complete': logged(vacuum),
    'DELETE /api/completions/99': offline,
  })
  renderApp('/')
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))
  return user
}

async function failOneUndo() {
  const user = await openChores(logged(dishes))
  await user.click(await screen.findByRole('button', { name: 'Undo Dishes' }))
  return user
}

it('goes away when the phone is online again', async () => {
  await failOneUndo()
  expect(await screen.findByText(LOST)).toBeInTheDocument()

  act(() => void window.dispatchEvent(new Event('online')))

  expect(screen.queryByText(LOST)).not.toBeInTheDocument()
})

it('goes away when the next change works, on another chore too', async () => {
  const user = await failOneUndo()
  expect(await screen.findByText(LOST)).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Log Vacuum' }))

  await waitFor(() => expect(screen.queryByText(LOST)).not.toBeInTheDocument())
})

it('keeps the words of a refused log: internet does not change them', async () => {
  const user = await openChores({ status: 400, body: { error: 'Too many points.' } })
  expect(await screen.findByText('Too many points.')).toBeInTheDocument()

  act(() => void window.dispatchEvent(new Event('online')))
  await user.click(screen.getByRole('button', { name: 'Log Vacuum' }))

  await screen.findByRole('button', { name: 'Undo Vacuum' })
  expect(screen.getByText('Too many points.')).toBeInTheDocument()
})
