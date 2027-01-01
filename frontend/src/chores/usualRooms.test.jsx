// "Your usual" remembers the rooms of a person: "Vacuum: Downstairs" logs only downstairs, and the rest
// of the list stays the whole home and its rooms. Through the whole app with a fake API.

import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'
import { houseWithFloors } from '../test/homes'

const DAY = 24 * 60 * 60 * 1000
const daysAgo = (days) => new Date(Date.now() - days * DAY).toISOString()
const DOWNSTAIRS = [1, 2, 3, 4]
const ALL = [1, 2, 3, 4, 5, 6, 7]
const POST = '/api/tasks/10/complete'

const chore = (id, name, fields) => ({
  id,
  name,
  basePoints: 2,
  priority: 'low',
  hasOptions: false,
  membersAddOptions: false,
  requiresComment: false,
  category: null,
  options: [],
  roomScope: 'none',
  roomKind: null,
  roomId: null,
  roomPoints: null,
  lastByRoom: [],
  ...fields,
})
const vacuum = chore(10, 'Vacuum', { roomScope: 'home', basePoints: 4, roomPoints: 1 })
const lamp = chore(17, 'Fix a lamp')
const car = chore(18, 'Wash the car')

const people = { 1: 'Alp', 2: 'Linn' }
const roomsOf = (ids) =>
  houseWithFloors.rooms
    .filter(({ id }) => ids.includes(id))
    .map(({ id, name, floorId }) => ({
      id,
      name,
      floorName: houseWithFloors.floors.find((floor) => floor.id === floorId).name,
    }))

function logOf(task, days, roomIds = [], userId = 1) {
  return {
    id: task.id * 1000 + days * 10 + userId,
    task,
    user: { id: userId, username: people[userId], color: 'blue' },
    completedAt: daysAgo(days),
    quantity: 1,
    rooms: roomsOf(roomIds),
    isWholeHome: roomIds.length === ALL.length,
  }
}
// Three chores of your own, so the heading is "Your usual".
const others = [1, 2].flatMap((days) => [logOf(lamp, days), logOf(car, days)])
const vacuumed = (...lists) => lists.map((roomIds, index) => logOf(vacuum, index + 1, roomIds))

function answerTo(body) {
  const { roomIds = ALL, completedAt = new Date().toISOString() } = JSON.parse(body)
  const completion = {
    ...logOf(vacuum, 0, roomIds),
    id: 50,
    option: null,
    comment: null,
    completedAt,
    createdAt: new Date().toISOString(),
    pointsEarned: roomIds.length,
  }
  return { status: 201, body: { completion, sameDay: null } }
}

function setUp({ logs, tasks = [vacuum, lamp, car], more = {} } = {}) {
  markLogin()
  const routes = {
    'GET /api/auth/me': { body: { user: { ...alpInFlat, role: 'owner' } } },
    'GET /api/tasks': { body: { tasks } },
    'GET /api/rooms': { body: houseWithFloors },
    'GET /api/completions?days=30': { body: { completions: [...logs, ...others] } },
    [`POST ${POST}`]: ({ body }) => answerTo(body),
    'DELETE /api/completions/50': { status: 204, body: null },
    ...more,
  }
  const fetchMock = mockApi(routes)
  renderApp('/')
  return { routes, fetchMock, user: userEvent.setup() }
}

const usual = async (name = 'Your usual') =>
  within((await screen.findByRole('heading', { name })).closest('section'))
const usualVacuum = async (name) => (await usual(name)).getByRole('link', { name: /^Vacuum/ })
const sentRooms = (fetchMock) => sentBodies(fetchMock, 'POST', POST).map(({ roomIds }) => roomIds)

describe('a chore of the whole home in "Your usual"', () => {
  it('says the floor of last time with its points, and one tap logs exactly that', async () => {
    const { fetchMock, user } = setUp({ logs: vacuumed(DOWNSTAIRS, ALL) })
    expect(await usualVacuum()).toHaveTextContent(/^Vacuum: Downstairs 4 pts, 4 rooms$/)

    await user.click((await usual()).getByRole('button', { name: 'Log Vacuum: Downstairs' }))
    await findMessage('status', 'Logged Vacuum: Downstairs, +4 pts')
    expect(sentRooms(fetchMock)).toEqual([DOWNSTAIRS])
  })

  it('leaves the row under "Whole home" and the ones in the rooms as they are', async () => {
    const { fetchMock, user } = setUp({ logs: vacuumed(DOWNSTAIRS, ALL) })
    await usual()
    const whole = screen.getByRole('heading', { name: 'Whole home' }).closest('section')
    expect(within(whole).getByRole('link')).toHaveTextContent(/^Vacuum 7 pts, 7 rooms$/)
    await user.click(within(whole).getByRole('button', { name: 'Log Vacuum' }))
    await findMessage('status', /Logged Vacuum/)
    expect(sentRooms(fetchMock)).toEqual([undefined])
    // The check of only downstairs stays open: that tap was not here.
    expect((await usual()).getByRole('button', { name: 'Log Vacuum: Downstairs' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Log Vacuum: Upstairs office' })).toBeVisible()
  })

  it('stays the whole home for who did that the last time, or never did it', async () => {
    const { fetchMock, user } = setUp({ logs: vacuumed(ALL, DOWNSTAIRS) })
    expect(await usualVacuum()).toHaveTextContent(/^Vacuum 7 pts, 7 rooms$/)
    await user.click((await usual()).getByRole('button', { name: 'Log Vacuum' }))
    await findMessage('status', /Logged Vacuum/)
    expect(sentRooms(fetchMock)).toEqual([undefined])

    cleanup()
    // "Usual at home": the rooms of Linn say nothing about you.
    const ofLinn = [1, 2, 3].map((days) => logOf(vacuum, days, DOWNSTAIRS, 2))
    setUp({
      logs: ofLinn,
      more: { 'GET /api/completions?days=30': { body: { completions: ofLinn } } },
    })
    expect(await usualVacuum('Usual at home')).toHaveTextContent(/^Vacuum 7 pts, 7 rooms$/)
  })

  it('names one room, and a few, for who only does those', async () => {
    setUp({ logs: vacuumed([5], ALL) })
    expect(await usualVacuum()).toHaveTextContent(/^Vacuum: Upstairs bedroom 1 pt$/)
    cleanup()
    setUp({ logs: vacuumed([1, 2, 5, 6], ALL) })
    expect(await usualVacuum()).toHaveTextContent(
      /^Vacuum: Kitchen, Living room and 2 more 4 pts, 4 rooms$/,
    )
  })

  it('says who did these rooms today, and how many of them', async () => {
    const lastIn = (roomId, userId = 1) => ({
      roomId,
      completedAt: new Date().toISOString(),
      userId,
      username: people[userId],
      others: [],
    })
    const logs = vacuumed(DOWNSTAIRS, ALL)
    setUp({
      logs,
      tasks: [{ ...vacuum, lastByRoom: DOWNSTAIRS.map((id) => lastIn(id)) }, lamp, car],
    })
    expect(await usualVacuum()).toHaveTextContent(/, done today by You/)
    cleanup()
    setUp({ logs, tasks: [{ ...vacuum, lastByRoom: [lastIn(1, 2), lastIn(6, 2)] }, lamp, car] })
    expect(await usualVacuum()).toHaveTextContent(/1 of 4 rooms today$/)
  })

  it('has Undo in the row, and keeps its rooms for the whole visit', async () => {
    const { routes, user } = setUp({ logs: vacuumed(DOWNSTAIRS, ALL) })
    await user.click((await usual()).getByRole('button', { name: 'Log Vacuum: Downstairs' }))
    const undo = await (await usual()).findByRole('button', { name: 'Undo Vacuum: Downstairs' })
    routes['GET /api/completions?days=30'] = {
      body: { completions: [logOf(vacuum, 0, [5]), ...others] },
    }
    await user.click(undo)
    await findMessage('status', 'Removed Vacuum: Downstairs, -4 pts')
    act(() => window.dispatchEvent(new Event('focus')))
    expect(await usualVacuum()).toHaveTextContent(/^Vacuum: Downstairs/)
  })

  it('starts the log sheet with these rooms, and a log for another day leaves the check open', async () => {
    const { fetchMock, user } = setUp({ logs: vacuumed(DOWNSTAIRS, ALL) })
    await user.click((await usual()).getByRole('button', { name: 'More for Vacuum: Downstairs' }))
    const sheet = within(screen.getByRole('dialog'))
    expect(sheet.getByRole('radio', { name: /^Downstairs/ })).toBeChecked()
    await user.click(sheet.getByRole('button', { name: 'Another day, amount or note' }))
    await user.click(sheet.getByRole('radio', { name: 'Yesterday' }))
    await user.click(sheet.getByRole('button', { name: /^Log/ }))
    await waitFor(() => expect(sentRooms(fetchMock)).toEqual([DOWNSTAIRS]))
    const undo = await (await usual()).findByRole('button', { name: 'Undo Vacuum: Downstairs' })
    expect(undo).toBeInTheDocument()
    const check = (await usual()).getByRole('button', { name: 'Log Vacuum: Downstairs' })
    expect(check).not.toHaveClass('button-check-done')
  })

  it('logs these rooms also while the rooms of the home load or did not load', async () => {
    const { fetchMock, user } = setUp({
      logs: vacuumed(DOWNSTAIRS, ALL),
      more: { 'GET /api/rooms': { status: 500, body: { error: 'Something went wrong.' } } },
    })
    expect(await usualVacuum()).toHaveTextContent(
      /^Vacuum: Kitchen, Living room and 2 more 4 pts, 4 rooms$/,
    )
    await user.click((await usual()).getByRole('button', { name: /^Log Vacuum/ }))
    await findMessage('status', /^Logged Vacuum/)
    expect(sentRooms(fetchMock)).toEqual([DOWNSTAIRS])
  })

  it('says for which rooms another log waits, before a tap sends it', async () => {
    const { routes, fetchMock, user } = setUp({ logs: vacuumed(DOWNSTAIRS, ALL) })
    routes[`POST ${POST}`] = () => {
      throw new TypeError('Failed to fetch')
    }
    await user.click(await screen.findByRole('button', { name: 'Log Vacuum' }))
    await findMessage('alert', 'Not logged')
    const row = (await usualVacuum()).closest('li')
    expect(row).not.toHaveTextContent('Not logged')
    await user.click(within(row).getByRole('button', { name: 'Log Vacuum: Downstairs' }))
    expect(row).toHaveTextContent('It is for: Whole home.')
    expect(sentRooms(fetchMock)).toEqual([undefined])
  })
})
