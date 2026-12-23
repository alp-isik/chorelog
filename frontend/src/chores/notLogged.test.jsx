// A log that did not reach the API: "Not logged" stays with its "Try again" until the log is
// there. Through the whole app with a fake API.

import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { saveToken } from '../api/request'
import { alpInFlat, mockApi, renderApp, sentBodies, sentIds } from '../test/helpers'

const LOG_DISHES = '/api/tasks/10/complete'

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
    peopleToday: [],
    myLogToday: null,
  }
}

const dishes = makeChore(10, 'Dishes')
const vacuum = makeChore(12, 'Vacuum')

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
const goOnline = () => act(async () => void window.dispatchEvent(new Event('online')))

async function failOneLog() {
  saveToken('tok')
  const routes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/tasks': { body: { tasks: [dishes, vacuum] } },
    [`POST ${LOG_DISHES}`]: offline,
    'POST /api/tasks/12/complete': logged(vacuum),
  }
  const fetchMock = mockApi(routes)
  renderApp('/')
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))
  await screen.findByText('Not logged: no connection.')
  return { user, routes, fetchMock }
}

it('stays when the phone is online again and another log works, and sends nothing', async () => {
  const { user, fetchMock } = await failOneLog()

  await goOnline()
  await user.click(screen.getByRole('button', { name: 'Log Vacuum' }))
  await screen.findByRole('button', { name: 'Undo Vacuum' })

  expect(screen.getByText('Not logged: no connection.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  expect(sentBodies(fetchMock, 'POST', LOG_DISHES)).toHaveLength(1)
})

it('is there again after another tab', async () => {
  const { user } = await failOneLog()

  await user.click(screen.getByRole('link', { name: 'People' }))
  await screen.findByRole('heading', { name: 'People' })
  await user.click(screen.getByRole('link', { name: 'Chores' }))

  expect(await screen.findByText('Not logged: no connection.')).toBeInTheDocument()
})

it('logs with "Try again", as the same log, and then goes away', async () => {
  const { user, routes, fetchMock } = await failOneLog()

  routes[`POST ${LOG_DISHES}`] = logged(dishes)
  await user.click(screen.getByRole('button', { name: 'Try again' }))

  await screen.findByRole('button', { name: 'Undo Dishes' })
  expect(screen.queryByText(/Not logged/)).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Log Dishes/ })).toHaveFocus()
  const [first, second] = sentIds(fetchMock, LOG_DISHES)
  expect(second).toBe(first)
})

it('goes away when the list shows that the log was saved, and only the answer got lost', async () => {
  const { routes } = await failOneLog()

  const saved = { ...dishes, myLogToday: { id: 99, completedAt: new Date().toISOString() } }
  routes['GET /api/tasks'] = { body: { tasks: [saved, vacuum] } }
  await userEvent.click(screen.getByRole('link', { name: 'Chores' }))

  await waitFor(() => expect(screen.queryByText(/Not logged/)).not.toBeInTheDocument())

  // Taken back somewhere else: the words stay away.
  routes['GET /api/tasks'] = { body: { tasks: [dishes, vacuum] } }
  await userEvent.click(screen.getByRole('link', { name: 'Chores' }))
  await waitFor(() => expect(screen.queryByText('You')).not.toBeInTheDocument())
  expect(screen.queryByText(/Not logged/)).not.toBeInTheDocument()
})

it('is not what the row says when only an undo failed', async () => {
  const { user, routes } = await failOneLog()
  routes[`POST ${LOG_DISHES}`] = logged(dishes)
  routes['DELETE /api/completions/99'] = offline
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  const undo = await screen.findByRole('button', { name: 'Undo Dishes' })
  await user.click(undo)

  expect(await screen.findByText(/^Can't reach ChoreLog/)).toBeInTheDocument()
  expect(screen.queryByText(/Not logged/)).not.toBeInTheDocument()
})

it('stays in the open sheet, and closing the sheet gives the log up', async () => {
  const { user } = await failOneLog()
  await user.click(screen.getByRole('button', { name: 'More for Dishes' }))
  expect(screen.queryByText(/Not logged/)).not.toBeInTheDocument()

  const sheet = within(await screen.findByRole('dialog'))
  await user.click(sheet.getByRole('button', { name: /^Log/ }))
  await screen.findByText('Not logged: no connection.')
  await goOnline()

  expect(screen.getByText('Not logged: no connection.')).toBeInTheDocument()
  await user.click(sheet.getByRole('button', { name: 'Close' }))
  expect(screen.queryByText(/Not logged/)).not.toBeInTheDocument()
})
