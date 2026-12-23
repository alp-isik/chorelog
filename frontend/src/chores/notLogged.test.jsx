// A log that got no answer: "Not logged" stays with its "Try again" until the API has the log,
// and it is never there twice. Through the whole app, with a small fake API that keeps the logs.

import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { saveToken } from '../api/request'
import { alpInFlat, findMessage, mockApi, renderApp } from '../test/helpers'
import { dayKey } from '../time/time'
import { forgetNotLogged } from './notLogged'

const ZONE = 'Europe/Oslo'
const MINUTE = 60 * 1000
const mia = { ...alpInFlat, id: 2, username: 'Mia' }
const WORDS = /^Not logged/

const makeChore = (id, name) => ({
  id,
  name,
  basePoints: 2,
  priority: 'low',
  hasOptions: false,
  requiresComment: false,
  category: null,
  options: [],
})
const dishes = makeChore(10, 'Dishes')
const vacuum = makeChore(12, 'Vacuum')

const noAnswer = () => {
  throw new TypeError('Failed to fetch')
}

let server

// net: 'on', 'off' (nothing gets there) or 'lost' (a log is saved, its answer does not come back).
function makeServer() {
  const state = { net: 'on', user: alpInFlat, logs: [], sent: 0, asked: 0 }

  function add(task, { requestId, quantity = 1, comment = null, completedAt } = {}) {
    const user = { id: state.user.id, username: state.user.username }
    const now = new Date().toISOString()
    const log = { id: state.logs.length + 1, task, option: null, quantity, comment, user }
    Object.assign(log, { pointsEarned: 2 * quantity, createdAt: now, requestId })
    log.completedAt = completedAt ?? now
    state.logs.push(log)
    return log
  }
  const isMine = (log, task) => log.user.id === state.user.id && log.task.id === task.id
  const sentLog = (task, requestId) =>
    state.logs.find((log) => isMine(log, task) && log.requestId === requestId)
  const isToday = (log) => dayKey(new Date(log.completedAt), ZONE) === dayKey(new Date(), ZONE)

  function listed(task) {
    const mine = state.logs.filter((log) => isMine(log, task) && isToday(log)).at(-1) ?? null
    const people = mine ? [{ id: mine.user.id, username: mine.user.username, times: 1 }] : []
    return {
      ...task,
      lastLoggedAt: mine?.completedAt ?? null,
      lastLoggedBy: mine?.user ?? null,
      peopleToday: people,
      myLogToday: mine,
    }
  }
  // What got lost on its way arrives after all, and the phone never hears of it.
  const saveLastTry = () => add(dishes, state.lastTry)
  const online = (answer) => (options, url) => {
    if (options.method === 'POST') {
      state.lastTry = JSON.parse(options.body)
    }
    if (state.net === 'off') {
      noAnswer()
    }
    return answer(options, url)
  }
  const routes = {
    'GET /api/auth/me': online(() => ({ body: { user: state.user } })),
    'GET /api/tasks': online(() => ({ body: { tasks: [dishes, vacuum].map(listed) } })),
    'GET /api/completions?days=30': online(() => ({
      body: { completions: state.usual ?? [] },
    })),
  }
  for (const task of [dishes, vacuum]) {
    routes[`POST /api/tasks/${task.id}/complete`] = online(({ body }) => {
      state.sent += 1
      const input = JSON.parse(body)
      const completion = sentLog(task, input.requestId) ?? add(task, input)
      if (state.net === 'lost') {
        noAnswer()
      }
      return { status: 201, body: { completion, sameDay: null } }
    })
    routes[`GET /api/tasks/${task.id}/complete/:requestId`] = online((_, url) => {
      state.asked += 1
      return { body: { completion: sentLog(task, url.split('/').at(-1)) ?? null, sameDay: null } }
    })
  }
  return Object.assign(state, { routes, add, saveLastTry })
}

const daysOf = (logs) => logs.map((log) => dayKey(new Date(log.completedAt), ZONE))
const goOnline = () => act(async () => void window.dispatchEvent(new Event('online')))
const words = () => screen.findByText(WORDS)
const noWords = () => waitFor(() => expect(screen.queryByText(WORDS)).not.toBeInTheDocument())
// The page closes, and opens again later.
function openAgain(path) {
  cleanup()
  forgetNotLogged()
  renderApp(path)
}

beforeEach(() => {
  saveToken('tok')
  server = makeServer()
  mockApi(server.routes)
})
afterEach(() => vi.useRealTimers())

// A log that never got to the API.
async function failOneLog() {
  renderApp('/')
  const user = userEvent.setup()
  const check = await screen.findByRole('button', { name: 'Log Dishes' })
  server.net = 'off'
  await user.click(check)
  await words()
  return user
}

const tryAgain = (user) => user.click(screen.getByRole('button', { name: 'Try again Dishes' }))
async function openMore(user) {
  await user.click(await screen.findByRole('button', { name: 'More for Dishes' }))
  return within(await screen.findByRole('dialog'))
}
const logIt = (user, sheet) => user.click(sheet.getByRole('button', { name: /^Log/ }))

it('stays when the phone is online again and another log works, and sends nothing', async () => {
  const user = await failOneLog()

  server.net = 'on'
  await goOnline()
  await user.click(screen.getByRole('button', { name: 'Log Vacuum' }))
  await screen.findByRole('button', { name: 'Undo Vacuum' })

  expect(screen.getByText('Not logged: no connection.')).toBeInTheDocument()
  expect(server.logs.map((log) => log.task.name)).toEqual(['Vacuum'])
})

it('is there again after another tab', async () => {
  const user = await failOneLog()

  server.net = 'on'
  await user.click(screen.getByRole('link', { name: 'People' }))
  await screen.findByRole('heading', { name: 'People' })
  await user.click(screen.getByRole('link', { name: 'Chores' }))

  expect(await words()).toBeInTheDocument()
})

it('logs with "Try again", and then goes away', async () => {
  const user = await failOneLog()

  server.net = 'on'
  await tryAgain(user)

  await screen.findByRole('button', { name: 'Undo Dishes' })
  await noWords()
  expect(screen.getByRole('button', { name: /Log Dishes/ })).toHaveFocus()
  expect(server.logs).toHaveLength(1)
})

it('counts as logged when only the answer got lost, and the next tap is a new log', async () => {
  const start = Date.now()
  const clock = vi.spyOn(Date, 'now').mockReturnValue(start)
  renderApp('/')
  const user = userEvent.setup()
  const check = await screen.findByRole('button', { name: 'Log Dishes' })
  server.net = 'lost'
  await user.click(check)

  await screen.findByRole('button', { name: 'Undo Dishes' })
  expect(screen.queryByText(WORDS)).not.toBeInTheDocument()
  expect(await findMessage('status', 'Logged Dishes, +2 pts')).toBeInTheDocument()

  server.net = 'on'
  clock.mockReturnValue(start + 2 * MINUTE)
  await user.click(screen.getByRole('button', { name: /Log Dishes/ }))

  await waitFor(() => expect(server.logs).toHaveLength(2))
})

it('is one log when "Try again" comes an hour after a lost answer', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T12:00:00Z') })
  const user = await failOneLog()
  server.saveLastTry()

  vi.setSystemTime(new Date('2026-12-23T13:00:00Z'))
  server.net = 'lost'
  await tryAgain(user)

  await noWords()
  expect(server.logs).toHaveLength(1)
})

it('goes away when the phone is online again and the log was saved', async () => {
  await failOneLog()
  server.saveLastTry()

  server.net = 'on'
  await goOnline()

  await noWords()
  expect(server.sent).toBe(0)
  expect(await screen.findByText('You')).toBeInTheDocument()
})

it('stays when you log the chore on another phone', async () => {
  const user = await failOneLog()
  server.add(dishes)

  server.net = 'on'
  await user.click(screen.getByRole('link', { name: 'Chores' }))
  await screen.findByText('You')
  await waitFor(() => expect(server.asked).toBeGreaterThan(0))

  expect(screen.getByText(WORDS)).toBeInTheDocument()
})

it('from a sheet for yesterday: a lost answer counts as logged', async () => {
  renderApp('/')
  const user = userEvent.setup()
  const sheet = await openMore(user)
  await user.click(sheet.getByRole('radio', { name: 'Yesterday' }))
  server.net = 'lost'
  await logIt(user, sheet)

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(await findMessage('status', 'Logged Dishes for yesterday')).toBeInTheDocument()
  expect(screen.queryByText(WORDS)).not.toBeInTheDocument()
  expect(server.logs).toHaveLength(1)
})

it('changed in the sheet after it was saved: one log, and the app says which one', async () => {
  renderApp('/')
  const user = userEvent.setup()
  const sheet = await openMore(user)
  server.net = 'off'
  await logIt(user, sheet)
  await words()
  server.saveLastTry()

  server.net = 'on'
  await user.click(sheet.getByRole('button', { name: 'One more' }))
  await logIt(user, sheet)

  expect(await findMessage('status', 'Your first try was logged after all: 1× Dishes')).toBeTruthy()
  expect(server.logs.map((log) => log.quantity)).toEqual([1])
})

it('changed in the sheet before it was saved: the changed log', async () => {
  const user = await failOneLog()
  const sheet = await openMore(user)
  expect(sheet.getByText('Not logged: no connection.')).toBeInTheDocument()

  server.net = 'on'
  await user.click(sheet.getByRole('button', { name: 'One more' }))
  await logIt(user, sheet)

  await noWords()
  expect(server.logs.map((log) => log.quantity)).toEqual([2])
})

it('stays after its sheet closes, and opens again with what it holds', async () => {
  renderApp('/')
  const user = userEvent.setup()
  let sheet = await openMore(user)
  await user.click(sheet.getByRole('button', { name: 'One more' }))
  await user.click(sheet.getByRole('radio', { name: 'Yesterday' }))
  server.net = 'off'
  await logIt(user, sheet)
  await words()
  await user.click(sheet.getByRole('button', { name: 'Close' }))
  expect(await screen.findByText('Not logged for yesterday: no connection.')).toBeInTheDocument()

  sheet = await openMore(user)
  server.net = 'on'
  await logIt(user, sheet)

  await noWords()
  expect(server.logs.map((log) => log.quantity)).toEqual([2])
})

// The chore stands in "Your usual" and in its category.
function makeUsual() {
  server.usual = [1, 2, 3].map((id) => ({
    id: 100 + id,
    task: { id: 10, name: 'Dishes' },
    option: null,
    user: { id: 1, username: 'Alp' },
    completedAt: new Date(Date.now() - id * 24 * 60 * MINUTE).toISOString(),
    createdAt: new Date(Date.now() - id * 24 * 60 * MINUTE).toISOString(),
  }))
}

it('is one log when "Try again" is tapped in both rows of a chore', async () => {
  makeUsual()
  renderApp('/')
  const user = userEvent.setup()
  const [check] = await screen.findAllByRole('button', { name: 'Log Dishes' })
  server.net = 'off'
  await user.click(check)
  await waitFor(() => expect(screen.getAllByText(WORDS)).toHaveLength(2))

  server.net = 'on'
  const buttons = screen.getAllByRole('button', { name: 'Try again Dishes' })
  act(() => buttons.forEach((button) => button.click()))

  await noWords()
  expect(server.logs).toHaveLength(1)
})

it('says so in both rows when its sheet closed before it failed, and goes from both', async () => {
  makeUsual()
  renderApp('/')
  const user = userEvent.setup()
  await user.click((await screen.findAllByRole('button', { name: 'More for Dishes' }))[0])
  const sheet = within(await screen.findByRole('dialog'))
  await user.click(sheet.getByRole('radio', { name: 'Yesterday' }))
  const post = server.routes['POST /api/tasks/10/complete']
  let fail
  server.routes['POST /api/tasks/10/complete'] = () =>
    new Promise((_, reject) => (fail = () => reject(new TypeError('Failed to fetch'))))
  await logIt(user, sheet)
  await user.click(sheet.getByRole('button', { name: 'Close' }))
  await act(async () => fail())
  await user.click(screen.getByRole('link', { name: 'People' }))
  await screen.findByRole('heading', { name: 'People' })
  await user.click(screen.getByRole('link', { name: 'Chores' }))
  await waitFor(() => expect(screen.getAllByText(WORDS)).toHaveLength(2))

  server.routes['POST /api/tasks/10/complete'] = post
  await user.click(screen.getAllByRole('button', { name: 'Try again Dishes' })[1])

  await noWords()
  expect(screen.queryByRole('button', { name: 'Try again Dishes' })).not.toBeInTheDocument()
  expect(server.logs).toHaveLength(1)
  expect(daysOf(server.logs)).not.toContain(dayKey(new Date(), ZONE))
})

it('is there after a reload of the page', async () => {
  await failOneLog()

  server.net = 'on'
  openAgain('/')

  expect(await words()).toBeInTheDocument()
  await tryAgain(userEvent.setup())
  await noWords()
  expect(server.logs).toHaveLength(1)
})

it('counts for the day it was done when "Try again" comes after midnight', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T22:59:00Z') })
  const user = await failOneLog()

  vi.setSystemTime(new Date('2026-12-23T23:01:00Z'))
  server.net = 'on'
  await tryAgain(user)

  await noWords()
  expect(daysOf(server.logs)).toEqual(['2026-12-23'])
})

it('never shows for another person on the same phone', async () => {
  await failOneLog()

  server.net = 'on'
  server.user = mia
  openAgain('/')
  await userEvent.click(await screen.findByRole('button', { name: 'Log Dishes' }))
  await screen.findByRole('button', { name: 'Undo Dishes' })

  expect(screen.queryByText(WORDS)).not.toBeInTheDocument()
  expect(server.logs.map((log) => log.user.id)).toEqual([2])

  server.user = alpInFlat
  openAgain('/')
  expect(await words()).toBeInTheDocument()
})

it('goes away when the API refuses the log, with its reason', async () => {
  const user = await failOneLog()

  server.net = 'on'
  server.routes['POST /api/tasks/10/complete'] = { status: 400, body: { error: 'Too old.' } }
  await tryAgain(user)

  expect(await screen.findByText('Too old.')).toBeInTheDocument()
  expect(screen.queryByText(WORDS)).not.toBeInTheDocument()
})

it('stays when the server is down, and says so', async () => {
  const user = await failOneLog()
  screen.getByRole('button', { name: 'Try again Dishes' }).focus()

  server.net = 'on'
  server.routes['POST /api/tasks/10/complete'] = { status: 503 }
  await tryAgain(user)

  expect(
    await screen.findByText('Not logged. ChoreLog is not answering. Try again later.'),
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Try again Dishes' })).toHaveFocus()
})

it('is not what the row says when only an undo failed', async () => {
  const user = await failOneLog()
  server.net = 'on'
  server.routes['DELETE /api/completions/1'] = noAnswer
  await tryAgain(user)
  await user.click(await screen.findByRole('button', { name: 'Undo Dishes' }))

  expect(await screen.findByText(/^Can't reach ChoreLog/)).toBeInTheDocument()
  expect(screen.queryByText(WORDS)).not.toBeInTheDocument()
})

it('"Log it again" with a lost answer is one log, and the row goes', async () => {
  const yesterday = new Date(Date.now() - 24 * 60 * MINUTE).toISOString()
  const old = server.add(dishes, { completedAt: yesterday })
  server.routes['GET /api/tasks/10'] = { body: { task: dishes } }
  server.routes['GET /api/completions/page'] = () => ({
    body: { completions: server.logs.filter((log) => !log.isGone), next: null },
  })
  server.routes[`DELETE /api/completions/${old.id}`] = () => {
    old.isGone = true
    return { body: {} }
  }
  renderApp('/stats')
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: /edit/i }))
  await user.click(await screen.findByRole('button', { name: /^Remove/ }))
  await user.click(await screen.findByRole('button', { name: 'Remove' }))
  await user.click(await screen.findByRole('button', { name: 'Log it again' }))
  const sheet = within(await screen.findByRole('dialog'))
  server.net = 'lost'
  await logIt(user, sheet)

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.queryByText(WORDS)).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Log it again' })).not.toBeInTheDocument()
  expect(server.logs).toHaveLength(2)
})
