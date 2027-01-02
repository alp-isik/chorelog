// The rooms on History through the whole app with a fake API: the way in, the list by floor, the
// page of one room, and the way to a chore and back.

import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, emptyChart, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

const HOUR_MS = 60 * 60 * 1000
const daysAgo = (days) => new Date(Date.now() - days * 24 * HOUR_MS).toISOString()

const alp = { id: 1, username: 'Alp', role: 'member', color: 'blue' }
const mia = { id: 2, username: 'Mia', role: 'owner', color: 'red' }
const floors = [
  { id: 1, name: 'Downstairs' },
  { id: 2, name: 'Upstairs' },
]

function lastLog(choreName, days, { id, username }) {
  return { choreName, doneAt: daysAgo(days), userId: id, username }
}

const roomsWithLast = [
  { id: 4, name: 'Kitchen', floorId: 1, last: lastLog('Vacuum', 1, alp) },
  { id: 5, name: 'Bathroom', floorId: 1, last: lastLog('Clean the toilet', 3, mia) },
  { id: 6, name: 'Bathroom', floorId: 2, last: null },
]
const onOneFloor = roomsWithLast.map((room) => ({ ...room, floorId: null }))

function kitchenStats(changes = {}) {
  return {
    room: { id: 4, name: 'Kitchen', floorName: 'Downstairs', inWholeHome: true },
    period: 'all',
    since: null,
    until: null,
    timeZone: 'Europe/Oslo',
    times: 5,
    people: [
      { ...alp, isMember: true, lastLoggedAt: daysAgo(1), times: 2 },
      { ...mia, isMember: true, lastLoggedAt: daysAgo(3), times: 3 },
    ],
    chores: [
      {
        id: 18,
        name: 'Vacuum',
        times: 4,
        lastLoggedAt: daysAgo(1),
        people: [
          { id: 1, times: 2 },
          { id: 2, times: 2 },
        ],
      },
      { id: 19, name: 'Dust', times: 1, lastLoggedAt: daysAgo(0), people: [{ id: 2, times: 1 }] },
    ],
    ...changes,
  }
}

const vacuumStats = {
  chore: { id: 18, name: 'Vacuum', isActive: true, category: null },
  period: 'all',
  since: null,
  until: null,
  timeZone: 'Europe/Oslo',
  times: 0,
  people: [],
  options: [],
  days: [{ day: '2026-12-18', people: [] }],
}
const noLogs = { body: { logs: [], next: null } }

function setUp({
  path = '/history/rooms',
  members = [alp, mia],
  home = { floors, rooms: roomsWithLast },
  hasOlderLogs = false,
  stats = kitchenStats(),
  routes: extra = {},
} = {}) {
  markLogin()
  const routes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/household': {
      body: { household: { ...alpInFlat.household, inviteCode: null, members } },
    },
    'GET /api/rooms': { body: home },
    'GET /api/rooms/stats': { body: { ...home, hasOlderLogs } },
    'GET /api/rooms/4/stats?period=all': { body: stats },
    'GET /api/stats/chores/18?period=all': { body: vacuumStats },
    'GET /api/chores/18/logs?period=all': noLogs,
    'GET /api/chores/18/logs?period=day': noLogs,
    ...extra,
  }
  const fetchMock = mockApi(routes)
  renderApp(path)
  return { routes, fetchMock, user: userEvent.setup() }
}

const findTitle = (name) => screen.findByRole('heading', { level: 1, name })
// The titles of the cards: in a home with one floor, the name of the household.
const floorNames = () =>
  screen.queryAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)

async function roomRows() {
  const links = await screen.findAllByRole('link', { name: /yesterday|days ago|Nothing logged/ })
  return links.map((link) => link.textContent)
}

describe('the way to the rooms', () => {
  it('is on History, and comes back to the same person', async () => {
    const { user } = setUp({
      path: '/history?person=2&chart=all',
      routes: {
        'GET /api/stats/chart?period=all': { body: emptyChart({ period: 'all' }) },
        'GET /api/logs/page?userId=2': noLogs,
      },
    })

    await user.click(await screen.findByRole('link', { name: 'See rooms' }))
    expect(await findTitle('Rooms')).toHaveFocus()
    expect(document.title).toBe('Rooms - ChoreLog')
    await user.click(screen.getByRole('link', { name: 'Back to History' }))

    expect(await findMessage('status', 'Logs of Mia')).toBeInTheDocument()
  })

  it('is not there in a home with no rooms, or when the rooms do not load', async () => {
    const down = { status: 503, body: { error: 'Down.' } }
    for (const answer of [{ body: { floors: [], rooms: [] } }, down]) {
      setUp({ path: '/history', routes: { 'GET /api/rooms': answer } })

      expect((await screen.findAllByText('Nothing logged yet this month.')).length).toBeGreaterThan(
        0,
      )
      expect(screen.queryByRole('link', { name: 'See rooms' })).not.toBeInTheDocument()
      cleanup()
    }
  })
})

describe('the list of rooms', () => {
  it('has each room under its floor, with what was done last, by whom and when', async () => {
    setUp()

    expect(await roomRows()).toEqual([
      'Kitchen Vacuum by you, yesterday',
      'Bathroom Clean the toilet by Mia, 3 days ago',
      'Bathroom Nothing logged yet.',
    ])
    expect(floorNames()).toEqual(['Downstairs', 'Upstairs'])
    const bar = within(screen.getByRole('navigation', { name: 'Main' }))
    expect(bar.getByRole('link', { name: 'History' })).toHaveAttribute('aria-current', 'page')
  })

  it('shows the fresh rooms when another admin just put the floors together', async () => {
    const together = { floors: [], rooms: onOneFloor, hasOlderLogs: false }
    setUp({ routes: { 'GET /api/rooms/stats': { body: together } } })

    expect(await roomRows()).toHaveLength(3)
    expect(floorNames()).toEqual([alpInFlat.household.name])
  })

  it('says that logs from before the rooms are not in it, while a room has none', async () => {
    const line = 'Logs from before the rooms are not here.'
    setUp({ hasOlderLogs: true })
    expect(await screen.findByText(line)).toBeInTheDocument()
    cleanup()

    setUp({ hasOlderLogs: true, home: { floors: [], rooms: onOneFloor.slice(0, 2) } })
    expect(await roomRows()).toHaveLength(2)
    expect(screen.queryByText(line)).not.toBeInTheDocument()
  })

  it('has one card with the name of the household in a home with one floor', async () => {
    setUp({ home: { floors: [], rooms: onOneFloor } })

    expect(await roomRows()).toHaveLength(3)
    expect(floorNames()).toEqual([alpInFlat.household.name])
  })

  it('does not say who did it to someone who lives alone', async () => {
    setUp({ members: [alp], home: { floors: [], rooms: [onOneFloor[0]] } })

    expect(await roomRows()).toEqual(['Kitchen Vacuum, yesterday'])
  })

  it('tells two people with the same name apart', async () => {
    const otherAlp = { ...mia, username: 'Alp' }
    const rooms = [{ ...onOneFloor[0], last: lastLog('Vacuum', 1, otherAlp) }]
    setUp({ members: [alp, otherAlp], home: { floors: [], rooms } })

    expect(await roomRows()).toEqual(['Kitchen Vacuum by Alp, yesterday'])
  })

  it('has the time for a log of today', async () => {
    const now = { ...lastLog('Vacuum', 0, mia), doneAt: new Date().toISOString() }
    setUp({ home: { floors: [], rooms: [{ ...onOneFloor[0], last: now }] } })

    const row = await screen.findByRole('link', { name: /^Kitchen/ })
    expect(row).toHaveTextContent(/Vacuum by Mia, \d{1,2}:\d{2}/)
  })

  it('says it when there are no rooms', async () => {
    setUp({ home: { floors: [], rooms: [] } })

    expect(await screen.findByText('This home has no rooms.')).toBeInTheDocument()
  })

  it('loads again after an error, and the focus goes to the heading', async () => {
    const { routes, user } = setUp({
      routes: { 'GET /api/rooms/stats': { status: 500, body: { error: 'Server error.' } } },
    })
    await findMessage('alert', 'Server error.')
    routes['GET /api/rooms/stats'] = { body: { floors, rooms: roomsWithLast, hasOlderLogs: false } }

    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await roomRows()).toHaveLength(3)
    expect(await findTitle('Rooms')).toHaveFocus()
  })
})

describe('the page of a room', () => {
  const openKitchen = () => setUp({ path: '/history/rooms/4' })

  it('says the floor, who did how much and what was done', async () => {
    openKitchen()

    expect(await findTitle('Downstairs kitchen')).toBeInTheDocument()
    expect(document.title).toBe('Downstairs kitchen - ChoreLog')
    expect(screen.getByText('Done 5 times.')).toBeInTheDocument()
    const who = within(screen.getByRole('list', { name: 'Who did it' })).getAllByRole('listitem')
    expect(who[0]).toHaveTextContent(/^MMia3×3 times, 60%$/)
    expect(who[1]).toHaveTextContent(/^AAlp \(you\)2×2 times, 40%$/)
    const chores = screen.getByRole('list', { name: 'What was done' })
    expect(within(chores).getByRole('link', { name: /^Vacuum/ })).toHaveTextContent(
      /yesterday.*4 times.*Alp \(you\) 2.*Mia 2/,
    )
    expect(within(chores).getByRole('link', { name: /^Dust/ })).toHaveTextContent(
      /today.*1 time.*Mia$/,
    )
    expect(screen.getByText('Chores for the whole home count here too.')).toBeInTheDocument()
  })

  it('says who was there last, only when more than one person was there today', async () => {
    const people = (mineAt) => [
      { ...alp, isMember: true, lastLoggedAt: mineAt, times: 2 },
      { ...mia, isMember: true, lastLoggedAt: new Date().toISOString(), times: 3 },
    ]
    const whoDidIt = async () =>
      within(await screen.findByRole('list', { name: 'Who did it' })).getAllByRole('listitem')
    setUp({ path: '/history/rooms/4', stats: kitchenStats({ people: people(daysAgo(0)) }) })
    for (const row of await whoDidIt()) {
      expect(row).toHaveTextContent(/last today, \d{1,2}:\d{2}/)
    }
    cleanup()

    setUp({ path: '/history/rooms/4', stats: kitchenStats({ people: people(daysAgo(1)) }) })
    for (const row of await whoDidIt()) {
      expect(row).not.toHaveTextContent('last today')
    }
  })

  it('has the name and the floor before the numbers load', async () => {
    const { user } = setUp({
      routes: { 'GET /api/rooms/4/stats?period=all': () => new Promise(() => {}) },
    })

    await user.click(await screen.findByRole('link', { name: /^Kitchen/ }))

    expect(await findTitle('Downstairs kitchen')).toHaveFocus()
    expect(screen.getByText('Loading…')).toBeInTheDocument()
  })

  it('opens a chore on the same period, and Back comes back to the room', async () => {
    const { user } = openKitchen()
    await user.click(await screen.findByRole('link', { name: /^Vacuum/ }))
    expect(await findTitle('Vacuum')).toHaveFocus()

    await user.click(screen.getByRole('link', { name: 'Back to the room' }))

    expect(await findTitle('Downstairs kitchen')).toHaveFocus()
    expect(screen.getByRole('link', { name: 'Back to Rooms' })).toBeInTheDocument()
  })

  it('loads another period, also an empty one', async () => {
    const week = kitchenStats({ period: 'week', since: daysAgo(1), times: 0, chores: [] })
    week.people = week.people.map((person) => ({ ...person, times: 0 }))
    const { fetchMock, user } = setUp({
      path: '/history/rooms/4',
      routes: { 'GET /api/rooms/4/stats?period=week': { body: week } },
    })
    await screen.findByText('Done 5 times.')

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Show history for' }),
      'This week',
    )

    expect(await screen.findByText('Nothing logged yet this week.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log a chore' })).toHaveAttribute('href', '/')
    expect(sentBodies(fetchMock, 'GET', '/api/rooms/4/stats?period=week')).toHaveLength(1)
  })

  it('has no floor in a home with one, and no line about the whole home for a balcony', async () => {
    const room = { id: 4, name: 'Balcony', floorName: null, inWholeHome: false }
    setUp({ path: '/history/rooms/4', stats: kitchenStats({ room }) })

    expect(await findTitle('Balcony')).toBeInTheDocument()
    expect(screen.queryByText('Downstairs')).not.toBeInTheDocument()
    expect(screen.queryByText(/whole home/)).not.toBeInTheDocument()
  })

  it('says it when the room was removed', async () => {
    const room = { ...kitchenStats().room, isActive: false }
    setUp({ path: '/history/rooms/4', stats: kitchenStats({ room }) })

    expect(await screen.findByText('This room is removed. Its logs stay.')).toBeInTheDocument()
    expect(screen.getByText('Done 5 times.')).toBeInTheDocument()
    expect(screen.queryByText(/whole home/)).not.toBeInTheDocument()
  })

  it('has no way to log a chore in a removed room with nothing logged', async () => {
    const room = { ...kitchenStats().room, isActive: false }
    setUp({
      path: '/history/rooms/4',
      stats: kitchenStats({ room, times: 0, people: [], chores: [] }),
    })

    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Log a chore' })).not.toBeInTheDocument()
  })

  it('says it at once when the person removed the room after a visit', async () => {
    const { routes, user } = setUp({
      home: {
        floors: [],
        rooms: onOneFloor.slice(0, 2).map((room) => ({ ...room, kind: null, inWholeHome: true })),
      },
      routes: {
        'GET /api/auth/me': { body: { user: { ...alpInFlat, role: 'admin' } } },
        'PUT /api/rooms': { body: { floors: [], rooms: [] } },
      },
    })
    const kitchen = kitchenStats()
    await user.click(await screen.findByRole('link', { name: /^Kitchen/ }))
    await screen.findByText('Done 5 times.')
    const bar = () => within(screen.getByRole('navigation', { name: 'Main' }))

    await user.click(bar().getByRole('link', { name: 'Chores' }))
    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
    await user.click(await screen.findByRole('button', { name: 'Edit Kitchen' }))
    await user.click(await screen.findByRole('button', { name: 'Take out this room' }))
    routes['GET /api/rooms/4/stats?period=all'] = {
      body: { ...kitchen, room: { ...kitchen.room, isActive: false } },
    }
    await user.click(screen.getByRole('button', { name: 'Take out room' }))
    await findMessage('status', 'Took out Kitchen. Its logs stay.')
    await user.click(bar().getByRole('link', { name: 'History' }))
    await user.click(await screen.findByRole('link', { name: 'See rooms' }))
    await user.click(await screen.findByRole('link', { name: /^Kitchen/ }))

    expect(await screen.findByText('This room is removed. Its logs stay.')).toBeInTheDocument()
  })

  it('has a way out when the room is gone or the address is wrong', async () => {
    const { user } = setUp({
      path: '/history/rooms/9',
      routes: {
        'GET /api/rooms/9/stats?period=all': { status: 404, body: { error: 'Room not found.' } },
      },
    })
    await findMessage('alert', 'Room not found.')
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()

    await user.click(screen.getAllByRole('link', { name: 'Back to Rooms' })[1])

    await waitFor(async () => expect(await roomRows()).toHaveLength(3))
  })

  it('says it when the numbers do not load, and tries again', async () => {
    const { routes, user } = setUp({
      path: '/history/rooms/4',
      routes: {
        'GET /api/rooms/4/stats?period=all': { status: 500, body: { error: 'Server error.' } },
      },
    })
    await findMessage('alert', 'Server error.')
    routes['GET /api/rooms/4/stats?period=all'] = { body: kitchenStats() }

    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Done 5 times.')).toBeInTheDocument()
  })
})
