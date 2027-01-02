// A log is never there twice and never lost: while it is on its way every page knows it, and with
// no answer "Not logged" stays with its "Try again" until the API has the log. Through the whole
// app, with a small fake API that keeps the logs.

import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, emptyChart, findMessage, mockApi, renderApp } from '../test/helpers'
import { dayKey, daysBefore, noonIn, today } from '../time/time'
import { forgetNotLogged } from './sendLog'

const ZONE = 'Europe/Oslo'
const MINUTE = 60 * 1000
const mia = { ...alpInFlat, id: 2, username: 'Mia' }
const SECOND = 1000
const WORDS = /^Not logged/
const ON_PHONE = 'chorelog.notLogged'

const makeChore = (id, name) => ({
  id,
  name,
  basePoints: 2,
  priority: 'low',
  hasOptions: false,
  requiresNote: false,
  category: null,
  options: [],
})
const dishes = makeChore(10, 'Dishes')
const vacuum = makeChore(12, 'Vacuum')

const noAnswer = () => {
  throw new TypeError('Failed to fetch')
}

let server

// net: 'on', 'off' (nothing gets there), 'lost' (a log is saved, its answer does not come back),
// 'hang' (a log waits until arrive() or getLost()) or 'hang saved' (saved, and no answer).
function makeServer() {
  const state = { net: 'on', user: alpInFlat, logs: [], sent: 0, asked: 0 }

  function add(chore, { requestId, quantity = 1, note = null, doneAt, secondsAgo = 0 } = {}) {
    const user = { id: state.user.id, username: state.user.username }
    const now = new Date(Date.now() - secondsAgo * SECOND).toISOString()
    const log = { id: state.logs.length + 1, chore, option: null, quantity, note, user }
    Object.assign(log, { pointsEarned: 2 * quantity, createdAt: now, requestId })
    log.doneAt = doneAt ?? now
    state.logs.push(log)
    return log
  }
  const isMine = (log, chore) => log.user.id === state.user.id && log.chore.id === chore.id
  const sentLog = (chore, requestId) =>
    state.logs.find((log) => isMine(log, chore) && log.requestId === requestId)
  const isToday = (log) => dayKey(new Date(log.doneAt), ZONE) === dayKey(new Date(), ZONE)

  function listed(chore) {
    const mine = state.logs.filter((log) => isMine(log, chore) && isToday(log)).at(-1) ?? null
    const people = mine ? [{ id: mine.user.id, username: mine.user.username, times: 1 }] : []
    return {
      ...chore,
      lastLoggedAt: mine?.doneAt ?? null,
      lastLoggedBy: mine?.user ?? null,
      peopleToday: people,
      myLogsToday: mine ? [mine] : [],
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
    'GET /api/chores': online(() => ({ body: { chores: [dishes, vacuum].map(listed) } })),
    'GET /api/logs?days=30': online(() => ({
      body: { logs: state.usual ?? [] },
    })),
  }
  for (const chore of [dishes, vacuum]) {
    routes[`POST /api/chores/${chore.id}/logs`] = online(async ({ body }) => {
      state.sent += 1
      const input = JSON.parse(body)
      if (state.net === 'hang') {
        await new Promise((resolve, reject) => {
          state.arrive = resolve
          state.getLost = () => reject(new TypeError('Failed to fetch'))
        })
      }
      const log = sentLog(chore, input.requestId) ?? add(chore, input)
      if (state.net === 'lost') {
        noAnswer()
      }
      if (state.net === 'hang saved') {
        await new Promise(() => {})
      }
      return { status: 201, body: { log, sameDay: null } }
    })
    routes[`GET /api/chores/${chore.id}/logs/sent/:requestId`] = online((_, url) => {
      state.asked += 1
      return { body: { log: sentLog(chore, url.split('/').at(-1)) ?? null, sameDay: null } }
    })
  }
  return Object.assign(state, { routes, add, saveLastTry })
}

const daysOf = (logs) => logs.map((log) => dayKey(new Date(log.doneAt), ZONE))
const goOnline = () => act(async () => void window.dispatchEvent(new Event('online')))
const words = () => screen.findByText(WORDS)
const noWords = () => waitFor(() => expect(screen.queryByText(WORDS)).not.toBeInTheDocument())
// The page closes, and opens again later.
function openAgain(path) {
  cleanup()
  forgetNotLogged()
  renderApp(path)
}
// Goes to People and back.
async function leaveAndComeBack(user) {
  await user.click(screen.getByRole('link', { name: 'People' }))
  await screen.findByRole('heading', { name: 'People' })
  await user.click(screen.getByRole('link', { name: 'Chores' }))
  await screen.findByRole('button', { name: 'Log Dishes' })
}
// Another tab of the browser wrote this on the phone.
function writeInOtherTab(value) {
  localStorage.setItem(ON_PHONE, value)
  act(() => window.dispatchEvent(new StorageEvent('storage', { key: ON_PHONE })))
}

beforeEach(() => {
  markLogin()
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
  expect(server.logs.map((log) => log.chore.name)).toEqual(['Vacuum'])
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
    chore: { id: 10, name: 'Dishes' },
    option: null,
    user: { id: 1, username: 'Alp' },
    doneAt: new Date(Date.now() - id * 24 * 60 * MINUTE).toISOString(),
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
  const post = server.routes['POST /api/chores/10/logs']
  let fail
  server.routes['POST /api/chores/10/logs'] = () =>
    new Promise((_, reject) => (fail = () => reject(new TypeError('Failed to fetch'))))
  await logIt(user, sheet)
  await user.click(sheet.getByRole('button', { name: 'Close' }))
  await act(async () => fail())
  await user.click(screen.getByRole('link', { name: 'People' }))
  await screen.findByRole('heading', { name: 'People' })
  await user.click(screen.getByRole('link', { name: 'Chores' }))
  await waitFor(() => expect(screen.getAllByText(WORDS)).toHaveLength(2))

  server.routes['POST /api/chores/10/logs'] = post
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
  server.routes['POST /api/chores/10/logs'] = { status: 400, body: { error: 'Too old.' } }
  await tryAgain(user)

  expect(await screen.findByText('Too old.')).toBeInTheDocument()
  expect(screen.queryByText(WORDS)).not.toBeInTheDocument()
})

it('stays when the server is down, and says so', async () => {
  const user = await failOneLog()
  screen.getByRole('button', { name: 'Try again Dishes' }).focus()

  server.net = 'on'
  server.routes['POST /api/chores/10/logs'] = { status: 503 }
  await tryAgain(user)

  expect(
    await screen.findByText('Not logged. ChoreLog is not answering. Try again later.'),
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Try again Dishes' })).toHaveFocus()
})

it('is not what the row says when only an undo failed', async () => {
  const user = await failOneLog()
  server.net = 'on'
  server.routes['DELETE /api/logs/1'] = noAnswer
  await tryAgain(user)
  await user.click(await screen.findByRole('button', { name: 'Undo Dishes' }))

  expect(await screen.findByText(/^Can't reach ChoreLog/)).toBeInTheDocument()
  expect(screen.queryByText(WORDS)).not.toBeInTheDocument()
})

it('"Log it again" with a lost answer is one log, and the row goes', async () => {
  const yesterday = new Date(Date.now() - 24 * 60 * MINUTE).toISOString()
  const old = server.add(dishes, { doneAt: yesterday })
  server.routes['GET /api/chores/10'] = { body: { chore: dishes } }
  server.routes['GET /api/logs/page'] = () => ({
    body: { logs: server.logs.filter((log) => !log.isGone), next: null },
  })
  server.routes[`DELETE /api/logs/${old.id}`] = () => {
    old.isGone = true
    return { body: {} }
  }
  server.routes['GET /api/stats/chart?period=all'] = { body: emptyChart({ period: 'all' }) }
  renderApp('/history?chart=all')
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: /edit/i }))
  await user.click(await screen.findByRole('button', { name: /^Change/ }))
  await user.click(await screen.findByRole('button', { name: 'Remove' }))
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

// A tap whose answer does not come yet.
async function sendSlowLog(net) {
  renderApp('/')
  const user = userEvent.setup()
  const check = await screen.findByRole('button', { name: 'Log Dishes' })
  server.net = net
  await user.click(check)
  return user
}
const isBusy = () =>
  screen.getByRole('button', { name: 'Log Dishes' }).getAttribute('aria-disabled') === 'true'

it('is one log when you leave the page while it is on its way, and tap again', async () => {
  const user = await sendSlowLog('hang')

  await leaveAndComeBack(user)
  expect(isBusy()).toBe(true)
  expect(screen.queryByText(WORDS)).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Log Dishes' }))
  await act(async () => server.arrive())

  expect(await screen.findByText('You')).toBeInTheDocument()
  expect(isBusy()).toBe(false)
  expect(await findMessage('status', 'Logged Dishes, +2 pts')).toBeInTheDocument()
  // Someone who taps again and again: the tap just after the answer is no new log.
  await user.click(screen.getByRole('button', { name: 'Log Dishes' }))
  expect(server.sent).toBe(1)
  expect(server.logs).toHaveLength(1)
})

it('says logged when the answer comes on another page, also with the focus nowhere', async () => {
  const user = await failOneLog()
  server.net = 'hang'
  await tryAgain(user)
  await user.click(screen.getByRole('link', { name: 'People' }))
  const heading = await screen.findByRole('heading', { name: 'People' })
  await waitFor(() => expect(heading).toHaveFocus())
  act(() => heading.blur())

  await act(async () => server.arrive())

  expect(await findMessage('status', 'Logged Dishes, +2 pts')).toBeInTheDocument()
  expect(screen.queryByText(/Could not log/)).not.toBeInTheDocument()
})

it('says "Not logged" on the page you came back to, only after the log got lost', async () => {
  const user = await sendSlowLog('hang')
  await leaveAndComeBack(user)

  await act(async () => server.getLost())
  expect(await words()).toBeInTheDocument()

  server.net = 'on'
  await tryAgain(user)
  await noWords()
  expect(server.logs).toHaveLength(1)
})

it('is known after a reload while it is on its way, and is one log with "Try again"', async () => {
  const start = new Date('2026-12-23T12:00:00Z')
  vi.useFakeTimers({ toFake: ['Date'], now: start })
  await sendSlowLog('hang')

  // Just before the app stops to wait for it.
  vi.setSystemTime(start.getTime() + 17.7 * SECOND)
  openAgain('/')
  await screen.findByRole('button', { name: 'Log Dishes' })
  await waitFor(() => expect(server.asked).toBeGreaterThan(0))
  expect(isBusy()).toBe(true)
  expect(screen.queryByText(WORDS)).not.toBeInTheDocument()

  expect(await words()).toBeInTheDocument()
  // It gets there after all, later than the app asked.
  server.saveLastTry()
  server.net = 'on'
  await tryAgain(userEvent.setup())
  await noWords()
  expect(server.logs).toHaveLength(1)
})

it('counts as logged when the page loads again before the answer came', async () => {
  await sendSlowLog('hang saved')

  openAgain('/')

  expect(await findMessage('status', 'Logged Dishes, +2 pts')).toBeInTheDocument()
  expect(isBusy()).toBe(false)
  expect(screen.queryByText(WORDS)).not.toBeInTheDocument()
  expect(server.logs).toHaveLength(1)
})

it('does not stay when the API refuses the first try', async () => {
  server.routes['POST /api/chores/10/logs'] = { status: 429, body: { error: 'Too many.' } }
  renderApp('/')
  await userEvent.click(await screen.findByRole('button', { name: 'Log Dishes' }))

  expect(await screen.findByText('Too many.')).toBeInTheDocument()
  expect(isBusy()).toBe(false)
  openAgain('/')
  await screen.findByRole('button', { name: 'Log Dishes' })
  expect(isBusy()).toBe(false)
  expect(screen.queryByText(WORDS)).not.toBeInTheDocument()
})

it('of another tab is known here, and a tap here is its second try', async () => {
  await failOneLog()
  const { requestId } = server.lastTry
  const kept = localStorage.getItem(ON_PHONE)
  localStorage.removeItem(ON_PHONE)
  server.net = 'on'
  openAgain('/')
  await screen.findByRole('button', { name: 'Log Dishes' })

  writeInOtherTab(kept)
  expect(await words()).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Log Dishes' }))

  await noWords()
  expect(server.logs.map((log) => log.requestId)).toEqual([requestId])
})

it('of another tab shows as logged here when the other tab has the answer', async () => {
  await sendSlowLog('hang')
  // This page is now the other one: it did not send the log.
  openAgain('/')
  await screen.findByRole('button', { name: 'Log Dishes' })
  await waitFor(() => expect(server.asked).toBeGreaterThan(0))
  expect(isBusy()).toBe(true)

  server.saveLastTry()
  writeInOtherTab('{}')

  expect(await screen.findByText('You')).toBeInTheDocument()
  expect(isBusy()).toBe(false)
})

it('keeps the time of the first tap when "Try again" comes later', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T16:59:00Z') })
  const user = await failOneLog()
  expect(server.lastTry.secondsAgo).toBeUndefined()

  vi.setSystemTime(new Date('2026-12-23T17:01:00Z'))
  server.net = 'on'
  await tryAgain(user)

  await noWords()
  expect(server.logs.map((log) => log.doneAt)).toEqual(['2026-12-23T16:59:00.000Z'])
})

it('moves the page only to the row that was tapped, and not when the page opens', async () => {
  makeUsual()
  const scrolledTo = []
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function scroll() {
    scrolledTo.push(this.closest('li'))
  })
  renderApp('/')
  const [check] = await screen.findAllByRole('button', { name: 'Log Dishes' })
  server.net = 'off'
  await userEvent.click(check)
  await waitFor(() => expect(screen.getAllByText(WORDS)).toHaveLength(2))

  await waitFor(() => expect(scrolledTo).toEqual([check.closest('li')]))

  server.net = 'on'
  openAgain('/')
  await waitFor(() => expect(screen.getAllByText(WORDS)).toHaveLength(2))
  expect(scrolledTo).toHaveLength(1)
})

it('keeps its day and its note when it waits since the fields had other names', async () => {
  const requestId = 'a-log-from-before'
  const completedAt = noonIn(daysBefore(today(ZONE), 2), ZONE).toISOString()
  const body = { quantity: 2, comment: 'Twice', completedAt }
  const old = { requestId, body, tappedAt: Date.now() - SECOND, sentAt: null, reason: '' }
  localStorage.setItem(ON_PHONE, JSON.stringify({ 1: { 10: old } }))
  renderApp('/')
  await words()
  await tryAgain(userEvent.setup())

  await noWords()
  expect(server.logs).toMatchObject([
    { requestId, quantity: 2, note: 'Twice', doneAt: completedAt },
  ])
  expect(server.lastTry).toEqual({ quantity: 2, note: 'Twice', doneAt: completedAt, requestId })
})

// What the phone holds for one chore, when something else wrote there. good: a real one.
const BROKEN = {
  'a text': () => 'abc',
  true: () => true,
  'an empty log': () => ({}),
  'no body': (good) => ({ ...good, body: undefined }),
  'an id that is a number': (good) => ({ ...good, requestId: 5 }),
  'an amount in words': (good) => ({ ...good, body: { quantity: 'many' } }),
  'a day that is no day': (good) => ({ ...good, body: { doneAt: 'zzz' } }),
  'a tap at no time': (good) => ({ ...good, tappedAt: 'zzz' }),
  'a tap at a time too far away': (good) => ({ ...good, tappedAt: 1e20 }),
  'a reason that is no text': (good) => ({ ...good, reason: {} }),
}

it.each(Object.keys(BROKEN))('is dropped when the phone holds %s in its place', async (what) => {
  await failOneLog()
  const kept = JSON.parse(localStorage.getItem(ON_PHONE))
  kept[1][10] = BROKEN[what](kept[1][10])
  localStorage.setItem(ON_PHONE, JSON.stringify(kept))
  server.net = 'on'
  openAgain('/')

  const check = await screen.findByRole('button', { name: 'Log Dishes' })
  expect(screen.queryByText(WORDS)).not.toBeInTheDocument()
  await userEvent.click(check)
  await screen.findByRole('button', { name: 'Undo Dishes' })
  expect(server.logs).toHaveLength(1)
})
