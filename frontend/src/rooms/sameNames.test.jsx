// Two chores with one name, "Change the bed sheets" in two rooms, through the whole app with a fake
// API: each list with no heading of the place says the place in the row.

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, emptyChart, mockApi, renderApp } from '../test/helpers'
import { houseWithFloors } from '../test/homes'

const alp = { id: 1, username: 'Alp', role: 'owner', color: 'blue' }
const DAY = 24 * 60 * 60 * 1000
const longAgo = new Date(Date.now() - 12 * DAY).toISOString()
const NAMES = [
  'Change the bed sheets: Downstairs living room',
  'Change the bed sheets: Upstairs bedroom',
  'Fold the laundry',
]

const makeChore = (id, name, fields) => ({
  id,
  name,
  basePoints: 3,
  priority: 'low',
  options: [],
  category: null,
  roomScope: 'none',
  roomKind: null,
  roomId: null,
  roomPoints: null,
  sharesName: false,
  lastByRoom: [],
  lastLoggedAt: longAgo,
  lastLoggedBy: { id: 1, username: 'Alp' },
  peopleToday: [],
  ...fields,
})
const sheets = { roomScope: 'room', sharesName: true }
const chores = [
  makeChore(10, 'Change the bed sheets', { ...sheets, roomId: 2 }),
  makeChore(11, 'Change the bed sheets', { ...sheets, roomId: 5 }),
  makeChore(12, 'Fold the laundry', {}),
]
const period = { period: 'all', since: null, until: null, timeZone: 'Europe/Oslo', previous: null }
const counted = chores.map((chore) => ({ ...chore, times: 1, people: [{ id: 1, times: 1 }] }))

function open(path, routes = {}) {
  markLogin()
  mockApi({
    'GET /api/auth/me': { body: { user: { ...alpInFlat, role: 'owner' } } },
    'GET /api/household': {
      body: { household: { ...alpInFlat.household, inviteCode: null, members: [alp] } },
    },
    'GET /api/rooms': { body: houseWithFloors },
    'GET /api/chores': { body: { chores: chores } },
    ...routes,
  })
  renderApp(path)
  return userEvent.setup()
}

const rowsIn = (list) =>
  within(list)
    .getAllByRole('listitem')
    .map((row) => row.textContent)
const startWith = (texts) => texts.map((text) => expect.stringMatching(new RegExp(`^${text}`)))

describe('two chores with one name', () => {
  it('say their place on How often', async () => {
    open('/history/how-often?period=all', {
      'GET /api/stats?period=all': { body: { ...period, chores: counted } },
    })
    const [first] = await screen.findAllByRole('link', { name: /^Change the bed sheets/ })
    expect(rowsIn(first.closest('ul'))).toEqual(startWith(NAMES))
  })

  it('say it in the top chores of a person', async () => {
    const people = [{ ...alp, points: 9, daysOff: 0 }]
    const user = open('/points?period=all', {
      'GET /api/household/points?period=all': { body: { ...period, members: people } },
      'GET /api/household/members/1/top-chores?period=all': {
        body: { ...period, chores: counted.map((one) => ({ ...one, points: 3 })) },
      },
    })
    await user.click(await screen.findByRole('button', { name: /^Alp.*top chores/ }))
    expect(rowsIn(await screen.findByRole('list', { name: 'Top chores' }))).toEqual(
      startWith(NAMES),
    )
  })

  it('say it in the logs of History', async () => {
    const logs = chores.map((chore, index) => ({
      id: 50 + index,
      chore,
      option: null,
      quantity: 1,
      note: null,
      user: alp,
      pointsEarned: 3,
      basePoints: 3,
      rooms: houseWithFloors.rooms
        .filter(({ id }) => id === chore.roomId)
        .map(({ id, name }) => ({ id, name, floorName: id === 2 ? 'Downstairs' : 'Upstairs' })),
      doneAt: longAgo,
      createdAt: longAgo,
    }))
    open('/history?chart=all', {
      'GET /api/logs/page': { body: { logs: logs, next: null } },
      'GET /api/stats/chart?period=all': { body: emptyChart({ period: 'all' }) },
    })
    for (const name of NAMES) {
      expect(await screen.findByRole('link', { name: new RegExp(name) })).toBeInTheDocument()
    }
  })

  it('say it in "Not done in a while", also on the button', async () => {
    const user = open('/')
    await user.click(await screen.findByRole('radio', { name: 'Not done in a while' }))
    for (const name of NAMES) {
      expect(screen.getByRole('link', { name: new RegExp(`^${name}`) })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: `Log ${name}` })).toBeInTheDocument()
    }
  })
})
