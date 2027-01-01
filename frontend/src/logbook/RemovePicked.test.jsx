// Removing several logs together, on the History page through the whole app with a fake API: the ticks of
// edit mode, the one question, and what stays when it fails.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, emptyChart, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

const HOUR_MS = 60 * 60 * 1000
const PAGE = '/api/completions/page'
const REMOVE = '/api/completions/remove'
const alp = { id: 1, username: 'Alp', role: 'member' }
const mia = { id: 2, username: 'Mia', role: 'owner' }
const admin = { ...alpInFlat, role: 'admin' }

function makeLog(id, name, person, hoursAgo = id) {
  const at = new Date(Date.now() - hoursAgo * HOUR_MS).toISOString()
  return {
    id,
    task: { id: id + 100, name, basePoints: 2, priority: 'medium' },
    option: null,
    quantity: 1,
    comment: null,
    user: { id: person.id, username: person.username },
    pointsEarned: 4,
    completedAt: at,
    createdAt: at,
  }
}

const LOGS = [
  makeLog(1, 'Dust', alp),
  makeLog(2, 'Mop', mia),
  makeLog(3, 'Dishes', alp),
  makeLog(4, 'Trash', mia),
]

async function setUp({ user = admin, logs = LOGS, next = null, routes: extra = {} } = {}) {
  markLogin()
  const group = { ...user.group, inviteCode: null, members: [alp, mia] }
  const person = { isMember: true, joinedOn: '2026-01-01', times: [1], daysOff: [0] }
  const chart = emptyChart({
    period: 'all',
    people: [
      { ...person, id: 1, username: 'Alp', color: 'blue' },
      { ...person, id: 2, username: 'Mia', color: 'pink' },
    ],
  })
  const routes = {
    'GET /api/auth/me': { body: { user } },
    'GET /api/group': { body: { group } },
    [`GET ${PAGE}`]: { body: { completions: logs, next } },
    'GET /api/stats/chart?period=all': { body: chart },
    [`POST ${REMOVE}`]: { body: { message: 'Completions deleted.' } },
    ...extra,
  }
  const fetchMock = mockApi(routes)
  renderApp('/history?chart=all')
  const visitor = userEvent.setup()
  await visitor.click(await screen.findByRole('button', { name: 'Edit list' }))
  return { routes, fetchMock, user: visitor }
}

const tickOf = (name) => screen.getByRole('checkbox', { name: new RegExp(`^Pick ${name} by`) })
// The words of a row with a box are not a link: a tap on them ticks it.
const rowOf = (name) => screen.queryByText(new RegExp(name), { selector: 'li span' })?.closest('li')
const removeButton = () => screen.queryByRole('button', { name: /^Remove \d+$/ })

async function pick(user, ...names) {
  for (const name of names) {
    await user.click(tickOf(name))
  }
}

it('has a tick only in edit mode, and only for a log that this person may remove', async () => {
  const old = makeLog(5, 'Old', alp, 31 * 24)
  const { user } = await setUp({ user: alpInFlat, logs: [...LOGS, old] })

  const names = screen.getAllByRole('checkbox').map((tick) => tick.getAttribute('aria-label'))
  expect(names).toEqual([
    expect.stringMatching(/^Pick Dust by Alp, .*\d/),
    expect.stringMatching(/^Pick Dishes by Alp, .*\d/),
  ])
  expect(removeButton()).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Stop editing' }))
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
})

it('asks once with how many, whose and the points, then removes them in one request', async () => {
  const { fetchMock, user } = await setUp()
  const chartLoads = () => sentBodies(fetchMock, 'GET', '/api/stats/chart?period=all').length
  const before = chartLoads()

  await pick(user, 'Mop', 'Dust', 'Dishes')
  await user.click(screen.getByRole('button', { name: 'Remove 3' }))
  const question = screen.getByText(
    "Remove 3 logs, 2 of yours and 1 of Mia's? Together you lose 12 pts.",
  )
  expect(question).toHaveFocus()
  expect(sentBodies(fetchMock, 'POST', REMOVE)).toEqual([])
  await user.click(screen.getByRole('button', { name: 'Remove' }))

  expect(await findMessage('status', /^Removed 3 logs, -12\spts$/)).toBeInTheDocument()
  expect(sentBodies(fetchMock, 'POST', REMOVE)).toEqual([{ ids: [1, 2, 3] }])
  expect(rowOf('Dust')).toBeUndefined()
  expect(rowOf('Trash')).toHaveFocus()
  expect(removeButton()).not.toBeInTheDocument()
  expect(screen.queryByText(/Log it again/)).not.toBeInTheDocument()
  await waitFor(() => expect(chartLoads()).toBeGreaterThan(before))
})

it.each([
  [['Dust'], 'Remove your "Dust"? You lose 4 pts.'],
  [['Mop', 'Trash'], "Remove 2 of Mia's logs? They lose 8 pts."],
])('says whose they are when all are of one person: %s', async (names, question) => {
  const { user } = await setUp()

  await pick(user, ...names)
  await user.click(removeButton())

  expect(screen.getByText(question)).toBeInTheDocument()
})

it('says nothing of points in a household that hides them', async () => {
  const group = { ...admin.group, pointsHidden: true }
  const { user } = await setUp({ user: { ...admin, group } })

  await pick(user, 'Dust', 'Mop')
  await user.click(removeButton())
  expect(screen.getByText("Remove 2 logs, 1 of yours and 1 of Mia's?")).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Remove' }))

  expect(await findMessage('status', 'Removed 2 logs.')).toBeInTheDocument()
})

it('keeps the ticks after "Cancel", with the focus on the button, and a tick can go again', async () => {
  const { fetchMock, user } = await setUp()
  await pick(user, 'Dust', 'Mop')
  await user.click(removeButton())
  await user.click(screen.getByRole('button', { name: 'Cancel' }))

  expect(screen.getByRole('button', { name: 'Remove 2' })).toHaveFocus()
  expect(tickOf('Dust')).toBeChecked()
  expect(sentBodies(fetchMock, 'POST', REMOVE)).toEqual([])

  await pick(user, 'Dust', 'Mop')
  expect(removeButton()).not.toBeInTheDocument()
})

it('closes the question when the last tick goes, and it stays closed for the next one', async () => {
  const { user } = await setUp()
  await pick(user, 'Dust')
  await user.click(removeButton())
  await pick(user, 'Dust')
  expect(screen.queryByText(/^Remove your "Dust"/)).not.toBeInTheDocument()

  await pick(user, 'Mop')
  expect(removeButton()).toBeInTheDocument()
})

it('says so when no answer comes, keeps the ticks, and works on a second try', async () => {
  const { routes, user } = await setUp()
  const works = routes[`POST ${REMOVE}`]
  routes[`POST ${REMOVE}`] = { status: 503, body: { error: 'The database is down.' } }
  await pick(user, 'Dust', 'Mop')
  await user.click(removeButton())
  await user.click(screen.getByRole('button', { name: 'Remove' }))

  expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()
  expect(tickOf('Dust')).toBeChecked()
  expect(tickOf('Mop')).toBeChecked()

  routes[`POST ${REMOVE}`] = works
  await user.click(screen.getByRole('button', { name: 'Remove' }))
  expect(await findMessage('status', /^Removed 2 logs/)).toBeInTheDocument()
  expect(screen.queryByText('The database is down.')).not.toBeInTheDocument()
})

it.each([
  [['Dust'], 'Could not remove Dust. The database is down.'],
  [['Dust', 'Mop'], 'Could not remove 2 logs. The database is down.'],
])('says which ones stayed when the person went on meanwhile: %s', async (names, problem) => {
  let fail
  const { user } = await setUp({
    routes: { [`POST ${REMOVE}`]: () => new Promise((resolve) => (fail = resolve)) },
  })
  await pick(user, ...names)
  await user.click(removeButton())
  await user.click(screen.getByRole('button', { name: 'Remove' }))
  await user.click(screen.getByRole('link', { name: 'People' }))
  await screen.findByRole('heading', { level: 1, name: 'People' })
  fail({ status: 503, body: { error: 'The database is down.' } })

  expect(await findMessage('alert', problem)).toBeInTheDocument()
})

it('clears the ticks with the crossed-out pencil', async () => {
  const { user } = await setUp()
  await pick(user, 'Dust')
  await user.click(screen.getByRole('button', { name: 'Stop editing' }))
  await user.click(screen.getByRole('button', { name: 'Edit list' }))

  expect(tickOf('Dust')).not.toBeChecked()
  expect(removeButton()).not.toBeInTheDocument()
})

it('clears the ticks for another person', async () => {
  const { user } = await setUp({
    routes: { [`GET ${PAGE}?userId=2`]: { body: { completions: [LOGS[1]], next: null } } },
  })
  await pick(user, 'Mop')
  const chart = screen.getByRole('list', { name: 'Chores of everyone' })
  await user.click(within(chart).getByRole('button', { name: /^Mia/ }))
  await waitFor(() => expect(rowOf('Dust')).toBeUndefined())

  expect(tickOf('Mop')).not.toBeChecked()
  expect(removeButton()).not.toBeInTheDocument()
})

it('keeps the ticks when "Show more" brings older logs, and takes both', async () => {
  const older = makeLog(9, 'Windows', alp)
  const { fetchMock, user } = await setUp({
    next: 'x_4',
    routes: { [`GET ${PAGE}?after=x_4`]: { body: { completions: [older], next: null } } },
  })
  await pick(user, 'Dust')
  await user.click(screen.getByRole('button', { name: 'Show more' }))
  await waitFor(() => expect(rowOf('Windows')).toBeTruthy())

  expect(tickOf('Dust')).toBeChecked()
  await pick(user, 'Windows')
  await user.click(screen.getByRole('button', { name: 'Remove 2' }))
  await user.click(screen.getByRole('button', { name: 'Remove' }))
  await findMessage('status', /^Removed 2 logs/)
  expect(sentBodies(fetchMock, 'POST', REMOVE)).toEqual([{ ids: [1, 9] }])
})

it('ticks a log with a tap anywhere on its words', async () => {
  const { user } = await setUp()

  await user.click(rowOf('Dust').querySelector('label'))
  expect(tickOf('Dust')).toBeChecked()
  await user.click(rowOf('Dust').querySelector('label'))

  expect(tickOf('Dust')).not.toBeChecked()
  expect(removeButton()).not.toBeInTheDocument()
})
