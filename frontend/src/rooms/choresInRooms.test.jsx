// Chores that are done in the rooms of a home: logging one, reading it back on History, and the form
// of a chore. Through the whole app with a fake API.

import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'
import { flatHome, houseWithFloors } from '../test/homes'

const VACUUM_URL = '/api/chores/10/logs'
const TOILET_URL = '/api/chores/11/logs'
const owner = { ...alpInFlat, role: 'owner' }

const makeChore = (id, name, fields) => ({
  id,
  name,
  basePoints: 4,
  priority: 'low',
  hasOptions: false,
  membersAddOptions: false,
  requiresNote: false,
  category: null,
  options: [],
  roomScope: 'none',
  roomKind: null,
  roomPoints: null,
  ...fields,
})
const vacuum = makeChore(10, 'Vacuum', { roomScope: 'home', roomPoints: 1 })
const toilet = makeChore(11, 'Clean the toilet', {
  basePoints: 2,
  roomScope: 'kind',
  roomKind: 'bathroom',
})

// The rooms of a log, as the API sends them.
function roomsOf(home, ids) {
  return home.rooms
    .filter((room) => ids.includes(room.id))
    .map(({ id, name, floorId }) => ({
      id,
      name,
      floorName: home.floors.find((floor) => floor.id === floorId)?.name ?? null,
    }))
}

function makeLog(chore, home, ids, fields) {
  const basePoints = ids.length > 0 ? (chore.roomPoints ?? chore.basePoints) : chore.basePoints
  return {
    id: 50,
    chore,
    user: { id: 1, username: 'Alp', color: 'blue' },
    option: null,
    quantity: 1,
    note: null,
    doneAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    rooms: roomsOf(home, ids),
    isWholeHome:
      ids.length > 0 && ids.length === home.rooms.filter((room) => room.inWholeHome).length,
    basePoints,
    pointsEarned: basePoints * Math.max(ids.length, 1),
    ...fields,
  }
}

const DAY_MS = 24 * 60 * 60 * 1000
const YESTERDAY = new Date(Date.now() - DAY_MS).toISOString()
const LAST_WEEK = new Date(Date.now() - 7 * DAY_MS).toISOString()

// The rooms of a log in lastByRoom, as GET /api/chores has them.
function lastIn({ rooms, doneAt, user }) {
  return rooms.map(({ id }) => ({
    roomId: id,
    doneAt,
    userId: user.id,
    username: user.username,
    others: [],
  }))
}

function setUp({ home = houseWithFloors, chores = [vacuum, toilet], path = '/', more = {} } = {}) {
  markLogin()
  const wholeHome = home.rooms.filter((room) => room.inWholeHome).map(({ id }) => id)
  const answerLog =
    (chore) =>
    ({ body }) => {
      const { roomIds = chore.roomScope === 'home' ? wholeHome : [] } = JSON.parse(body)
      return { status: 201, body: { log: makeLog(chore, home, roomIds), sameDay: null } }
    }
  const routes = {
    'GET /api/auth/me': { body: { user: owner } },
    'GET /api/chores': { body: { chores } },
    'GET /api/rooms': { body: home },
    'GET /api/categories': { body: { categories: [] } },
    [`POST ${VACUUM_URL}`]: answerLog(vacuum),
    [`POST ${TOILET_URL}`]: answerLog(toilet),
    ...more,
  }
  const fetchMock = mockApi(routes)
  renderApp(path)
  return { routes, fetchMock, user: userEvent.setup() }
}

const button = (name) => screen.getByRole('button', { name })
// The row over the chores has the floors too.
const sheetRadio = (name) => within(screen.getByRole('dialog')).getByRole('radio', { name })
const findSheetRadio = (name) => within(screen.getByRole('dialog')).findByRole('radio', { name })
// In all chores it stands under each bathroom, and one tap logs that one. A search has it once.
async function searchToilet(user) {
  await user.click(await screen.findByRole('button', { name: 'Search chores' }))
  await user.keyboard('toilet')
}
const openVacuum = async (user) =>
  user.click(await screen.findByRole('button', { name: 'More for Vacuum' }))

describe('a chore of the whole home', () => {
  it('logs every room with one tap, and its row says what that gives', async () => {
    const { fetchMock, user } = setUp()

    const row = await screen.findByRole('link', { name: /^Vacuum/ })
    await waitFor(() => expect(row).toHaveTextContent('7 pts, 7 rooms'))
    await user.click(button('Log Vacuum'))

    expect(await findMessage('status', /^Logged Vacuum: Whole home, \+7 pts$/)).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', VACUUM_URL)).toEqual([{}])
  })

  it('logs one floor from the sheet', async () => {
    const { fetchMock, user } = setUp()
    await openVacuum(user)

    expect(sheetRadio('Whole home')).toBeChecked()
    expect(screen.getByText('All 7 rooms, 1 pt each.')).toBeInTheDocument()
    await user.click(sheetRadio('Upstairs'))
    await user.click(button(/^Log it, \+3.pts$/))

    expect(await findMessage('status', 'Logged Vacuum: Upstairs, +3 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', VACUUM_URL)).toEqual([{ quantity: 1, roomIds: [5, 6, 7] }])
  })

  it('logs the picked rooms, and asks for one when none is picked', async () => {
    const { fetchMock, user } = setUp()
    await openVacuum(user)
    await user.click(screen.getByRole('radio', { name: 'Pick rooms' }))

    await user.click(button('Log it'))
    expect(await findMessage('alert', 'Tap the rooms you did.')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Kitchen' })).toHaveFocus()
    expect(sentBodies(fetchMock, 'POST', VACUUM_URL)).toEqual([])

    const upstairs = screen.getByRole('group', { name: 'Upstairs' })
    await user.click(screen.getByRole('checkbox', { name: 'Kitchen' }))
    await user.click(within(upstairs).getByRole('checkbox', { name: 'Bathroom' }))
    await user.click(button(/^Log it, \+2.pts$/))
    await findMessage('status', 'Logged Vacuum: Kitchen, Upstairs bathroom, +2 pts')
    expect(sentBodies(fetchMock, 'POST', VACUUM_URL)).toEqual([{ quantity: 1, roomIds: [1, 7] }])
  })

  it('offers the rooms of your last day with one tap, also after someone did the rest', async () => {
    const allButBedroom = [1, 2, 3, 4, 6, 7]
    const mine = makeLog(vacuum, houseWithFloors, allButBedroom, { id: 60, doneAt: LAST_WEEK })
    const others = makeLog(vacuum, houseWithFloors, [5], {
      id: 61,
      doneAt: YESTERDAY,
      user: { id: 2, username: 'Mia', color: 'red' },
    })
    const { fetchMock, user } = setUp({
      chores: [{ ...vacuum, lastByRoom: [...lastIn(mine), ...lastIn(others)] }],
      more: {
        'GET /api/chores/10/logs': { body: { logs: [others, mine], next: null } },
      },
    })
    await openVacuum(user)

    await user.click(await screen.findByRole('radio', { name: 'Same as last time' }))
    expect(screen.getByText('6 rooms, 1 pt each.')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Kitchen' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Bedroom' })).not.toBeChecked()
    // A change of them is a pick of its own.
    await user.click(screen.getByRole('checkbox', { name: 'Kitchen' }))
    expect(screen.getByRole('radio', { name: 'Pick rooms' })).toBeChecked()
    await user.click(screen.getByRole('radio', { name: 'Same as last time' }))
    await user.click(button(/^Log it, \+6.pts$/))

    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', VACUUM_URL)).toEqual([
        { quantity: 1, roomIds: allButBedroom },
      ]),
    )
  })

  it('offers all rooms of that day, also from two logs', async () => {
    const at = (hour) => `${YESTERDAY.slice(0, 10)}T${hour}:00:00.000Z`
    const first = makeLog(vacuum, houseWithFloors, [1, 2], { id: 60, doneAt: at('10') })
    const second = makeLog(vacuum, houseWithFloors, [5], { id: 61, doneAt: at('11') })
    const { user } = setUp({
      chores: [{ ...vacuum, lastByRoom: [...lastIn(first), ...lastIn(second)] }],
      more: {
        'GET /api/chores/10/logs': { body: { logs: [second, first], next: null } },
      },
    })
    await openVacuum(user)

    await user.click(await screen.findByRole('radio', { name: 'Same as last time' }))
    const picked = ['Kitchen', 'Living room', 'Bedroom']
    for (const name of picked) {
      expect(screen.getByRole('checkbox', { name })).toBeChecked()
    }
    expect(screen.getByText('3 rooms, 1 pt each.')).toBeInTheDocument()
  })

  it('does not offer them after a log of the whole home or a floor: those have a button', async () => {
    for (const ids of [
      [1, 2, 3, 4, 5, 6, 7],
      [5, 6, 7],
    ]) {
      const mine = makeLog(vacuum, houseWithFloors, ids, { doneAt: LAST_WEEK })
      const { user } = setUp({
        chores: [{ ...vacuum, lastByRoom: lastIn(mine) }],
        more: { 'GET /api/chores/10/logs': { body: { logs: [mine], next: null } } },
      })
      await openVacuum(user)
      await screen.findByText('All 7 rooms, 1 pt each.')
      // Nor an empty place for them.
      expect(screen.queryByText('Same as last time')).not.toBeInTheDocument()
      cleanup()
    }
  })

  it('holds a place for them only until a tap, when the answer has none', async () => {
    const mine = makeLog(vacuum, houseWithFloors, [5, 6, 7], { id: 60, doneAt: LAST_WEEK })
    const others = makeLog(vacuum, houseWithFloors, [5], {
      id: 61,
      doneAt: YESTERDAY,
      user: { id: 2, username: 'Mia', color: 'red' },
    })
    let answer
    const { user } = setUp({
      chores: [{ ...vacuum, lastByRoom: lastIn(mine).slice(1).concat(lastIn(others)) }],
      more: {
        'GET /api/chores/10/logs': () => new Promise((resolve) => (answer = resolve)),
      },
    })
    await openVacuum(user)
    expect(await screen.findByText('Same as last time')).toHaveClass('invisible')

    await act(async () => answer({ body: { logs: [others, mine], next: null } }))
    // Nothing moves by itself.
    expect(screen.getByText('Same as last time')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'Pick rooms' }))
    expect(screen.queryByText('Same as last time')).not.toBeInTheDocument()
  })

  it('says which rooms the whole home and a floor leave out', async () => {
    const attic = { id: 8, name: 'Winter balcony', kind: 'balcony', floorId: 2, inWholeHome: false }
    const cellar = { id: 9, name: 'Basement', kind: 'basement', floorId: 1, inWholeHome: false }
    const rooms = [...houseWithFloors.rooms, attic, cellar]
    const { user } = setUp({ home: { ...houseWithFloors, rooms } })
    await openVacuum(user)

    const line = 'All 7 rooms, 1 pt each. Not the balcony or the basement.'
    expect(screen.getByText(line)).toBeInTheDocument()
    await user.click(sheetRadio('Upstairs'))
    expect(screen.getByText('3 rooms, 1 pt each. Not the balcony.')).toBeInTheDocument()
    await user.click(sheetRadio('Pick rooms'))
    await user.click(screen.getByRole('checkbox', { name: 'Kitchen' }))
    expect(screen.getByText('Downstairs kitchen, 1 pt.')).toBeInTheDocument()
  })

  it.each([
    [['Garden', 'Front porch'], 'Not the garden or the front porch.'],
    [['Garden', "Nora's shed", 'Porch'], "Not the garden, Nora's shed or the porch."],
    [['Garden', 'Porch', 'Garage', 'Shed'], 'Not the garden, the porch and 2 more.'],
  ])('names the places outside that it leaves out: %s', async (names, words) => {
    const outside = names.map((name, index) => {
      return { id: 20 + index, name, kind: null, floorId: 1, inWholeHome: false }
    })
    const rooms = [...houseWithFloors.rooms, ...outside]
    const { user } = setUp({ home: { ...houseWithFloors, rooms } })
    await openVacuum(user)

    expect(screen.getByText(`All 7 rooms, 1 pt each. ${words}`)).toBeInTheDocument()
    await user.click(sheetRadio('Downstairs'))
    expect(screen.getByText(`4 rooms, 1 pt each. ${words}`)).toBeInTheDocument()
    await user.click(sheetRadio('Pick rooms'))
    expect(screen.getByRole('checkbox', { name: 'Garden' })).toBeInTheDocument()
  })

  // myLastAt is your last log in all of these rooms: the API compares them.
  it('says "You already did it" only when it was in the same room', async () => {
    const at = new Date(Date.now() - 1000).toISOString()
    const bedroom = makeLog(vacuum, houseWithFloors, [5], { id: 60, doneAt: at })
    const again = (ids) => ({
      status: 201,
      body: {
        log: makeLog(vacuum, houseWithFloors, ids),
        sameDay: { people: [], doneAt: at, myLastAt: ids.includes(5) ? at : null },
      },
    })
    for (const [ids, words] of [
      [[1], /^Logged Vacuum: Downstairs kitchen, \+1 pt$/],
      [[5], /^Logged Vacuum: Upstairs bedroom, \+1 pt\. You already did it (at|today)/],
    ]) {
      const { user } = setUp({
        chores: [{ ...vacuum, myLogsToday: [bedroom] }],
        more: { [`POST ${VACUUM_URL}`]: again(ids) },
      })
      await user.click(await screen.findByRole('button', { name: 'Log Vacuum' }))
      expect(await findMessage('status', words)).toBeInTheDocument()
      cleanup()
    }
  })

  it('has no floors in a home with one', async () => {
    const { user } = setUp({ home: flatHome })
    await openVacuum(user)

    const sheet = screen.getByRole('dialog')
    const places = within(sheet)
      .getAllByRole('radio')
      .map((radio) => radio.closest('label').textContent)
    expect(places.slice(0, 2)).toEqual(['Whole home', 'Pick rooms'])
  })

  it('logs with one tap while the rooms load', async () => {
    const { fetchMock, user } = setUp({ more: { 'GET /api/rooms': () => new Promise(() => {}) } })

    await user.click(await screen.findByRole('button', { name: 'Log Vacuum' }))
    await findMessage('status', 'Logged Vacuum')
    expect(sentBodies(fetchMock, 'POST', VACUUM_URL)).toEqual([{}])
  })

  it('says what one room gives when the rooms did not load', async () => {
    setUp({ more: { 'GET /api/rooms': { status: 500, body: { message: 'Down.' } } } })

    const row = await screen.findByRole('link', { name: /^Vacuum/ })
    await waitFor(() => expect(row).toHaveTextContent('1 pt a room'))
  })
})

describe('a log with no answer', () => {
  it('keeps its rooms for "Try again" and in the sheet', async () => {
    const noAnswer = () => {
      throw new TypeError('Failed to fetch')
    }
    const { routes, fetchMock, user } = setUp()
    const works = routes[`POST ${VACUUM_URL}`]
    routes[`POST ${VACUUM_URL}`] = noAnswer
    await openVacuum(user)
    await user.click(sheetRadio('Upstairs'))
    await user.click(button(/^Log it, /))
    await findMessage('alert', 'Not logged')
    await user.click(button('Close'))

    await openVacuum(user)
    expect(sheetRadio('Upstairs')).toBeChecked()
    await user.click(button('Close'))
    routes[`POST ${VACUUM_URL}`] = works
    await user.click(await screen.findByRole('button', { name: 'Try again Vacuum' }))

    await findMessage('status', 'Logged Vacuum: Upstairs, +3 pts')
    const [first, second] = sentBodies(fetchMock, 'POST', VACUUM_URL)
    expect(first.roomIds).toEqual([5, 6, 7])
    expect(second.roomIds).toEqual([5, 6, 7])
  })

  // "Upstairs" waits for a second try.
  async function waitWithUpstairs(user, routes) {
    routes[`POST ${VACUUM_URL}`] = () => {
      throw new TypeError('Failed to fetch')
    }
    await openVacuum(user)
    await user.click(sheetRadio('Upstairs'))
    await user.click(button('Another day, amount or note'))
    await user.click(button('One more'))
    await user.type(screen.getByLabelText('Note'), 'Under the beds')
    await user.click(button(/^Log it, /))
    await findMessage('alert', 'Not logged')
    await user.click(button('Close'))
    await user.click(button('Throw away'))
  }

  it('keeps the rooms when the sheet opens before the rooms are loaded', async () => {
    let load
    const { routes, fetchMock, user } = setUp()
    const works = routes[`POST ${VACUUM_URL}`]
    await waitWithUpstairs(user, routes)
    routes[`POST ${VACUUM_URL}`] = works
    routes['GET /api/rooms'] = () => new Promise((resolve) => (load = resolve))
    cleanup()
    renderApp()

    await user.click(await screen.findByRole('button', { name: 'More for Vacuum' }))
    await findMessage('status', 'Loading the rooms')
    await user.click(button('Log it'))
    expect(sentBodies(fetchMock, 'POST', VACUUM_URL)).toHaveLength(1)

    load({ body: houseWithFloors })
    expect(await findSheetRadio('Upstairs')).toBeChecked()
    await user.click(button(/^Log it, \+6.pts$/))
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', VACUUM_URL)[1]).toMatchObject({
        quantity: 2,
        roomIds: [5, 6, 7],
        note: 'Under the beds',
      }),
    )
  })

  it('stays when a room of it is gone, for the rooms that are still there', async () => {
    const { routes, fetchMock, user } = setUp()
    const works = routes[`POST ${VACUUM_URL}`]
    await waitWithUpstairs(user, routes)
    const gone = 'That room is not in this home any more.'
    routes[`POST ${VACUUM_URL}`] = { status: 409, body: { error: gone } }
    const rooms = houseWithFloors.rooms.filter(({ id }) => id !== 6)
    routes['GET /api/rooms'] = { body: { ...houseWithFloors, rooms } }

    await user.click(await screen.findByRole('button', { name: 'Try again Vacuum' }))
    await findMessage('alert', `Not logged. ${gone}`)
    expect(screen.getAllByText(new RegExp(gone))).toHaveLength(1)
    routes[`POST ${VACUUM_URL}`] = works
    await openVacuum(user)
    expect(sheetRadio('Upstairs')).toBeChecked()
    expect(screen.getByLabelText('Note')).toHaveValue('Under the beds')
    await user.click(button(/^Log it, /))

    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', VACUUM_URL)[2]).toMatchObject({
        quantity: 2,
        roomIds: [5, 7],
      }),
    )
  })

  it('asks for the rooms again when all of them are gone', async () => {
    const { routes, user } = setUp()
    await waitWithUpstairs(user, routes)
    routes['GET /api/rooms'] = {
      body: {
        floors: [],
        rooms: houseWithFloors.rooms.slice(0, 4).map((room) => ({ ...room, floorId: null })),
      },
    }
    cleanup()
    renderApp()
    await screen.findByText('4 pts')

    await openVacuum(user)

    expect(sheetRadio('Whole home')).not.toBeChecked()
    expect(screen.getByRole('radio', { name: 'Pick rooms' })).toBeChecked()
  })

  it('says when the first try was saved with other rooms', async () => {
    const { routes, user } = setUp()
    const works = routes[`POST ${VACUUM_URL}`]
    routes[`POST ${VACUUM_URL}`] = () => {
      throw new TypeError('Failed to fetch')
    }
    await openVacuum(user)
    await user.click(sheetRadio('Upstairs'))
    await user.click(button(/^Log it, /))
    await findMessage('alert', 'Not logged')
    // The API has the log of the first try.
    routes[`POST ${VACUUM_URL}`] = () =>
      works({ body: JSON.stringify({ quantity: 1, roomIds: [5, 6, 7] }) })
    await user.click(sheetRadio('Downstairs'))
    await user.click(button(/^Log it, /))

    await findMessage('status', 'Your first try was logged after all: 1× Vacuum: Upstairs.')
  })
})

describe('a chore of one kind of room', () => {
  it('asks which one when there are two, and a tap logs it', async () => {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const last = makeLog(toilet, houseWithFloors, [7], { doneAt: yesterday })
    const { fetchMock, user } = setUp({
      chores: [vacuum, { ...toilet, lastByRoom: lastIn(last) }],
    })
    await searchToilet(user)

    await user.click(button('Log Clean the toilet'))
    expect(screen.getByText('Which bathroom?')).toBeInTheDocument()
    expect(button('Downstairs, 2 pts')).toBeInTheDocument()
    expect(button('Both, 4 pts')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Upstairs, 2 pts, last yesterday' }))

    await findMessage('status', 'Logged Clean the toilet: Upstairs bathroom, +2 pts')
    expect(sentBodies(fetchMock, 'POST', TOILET_URL)).toEqual([{ quantity: 1, roomIds: [7] }])
  })

  it('logs both with one tap', async () => {
    const { fetchMock, user } = setUp()
    await searchToilet(user)
    await user.click(button('Log Clean the toilet'))
    await user.click(button('Both, 4 pts'))

    await findMessage('status', 'Logged Clean the toilet: Downstairs and upstairs bathroom, +4 pts')
    expect(sentBodies(fetchMock, 'POST', TOILET_URL)).toEqual([{ quantity: 1, roomIds: [4, 7] }])
  })

  it('logs with one tap when there is only one', async () => {
    const { fetchMock, user } = setUp({ home: flatHome })
    await screen.findAllByText('2 pts')

    await user.click(button('Log Clean the toilet'))
    await findMessage('status', /^Logged Clean the toilet, \+2 pts$/)
    expect(sentBodies(fetchMock, 'POST', TOILET_URL)).toEqual([{}])
  })

  it('asks for the room too when it has a list', async () => {
    const withList = {
      ...toilet,
      hasOptions: true,
      options: [{ id: 5, label: 'Quick', points: 1, isActive: true, parentId: null }],
    }
    const { fetchMock, user } = setUp({ chores: [vacuum, withList] })
    await searchToilet(user)
    await user.click(button('Log Clean the toilet'))
    await user.click(button(/^Quick/))
    expect(await findMessage('alert', 'Pick the bathroom.')).toBeInTheDocument()

    await user.click(sheetRadio('Upstairs'))
    await user.click(button(/^Quick/))
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', TOILET_URL)).toEqual([
        { quantity: 1, roomIds: [7], selectedOptionId: 5 },
      ]),
    )
  })
})

describe('the sheet while the rooms are not known', () => {
  const down = { status: 503, body: { error: 'Down.' } }

  it('waits, and has "Try again" when they did not load', async () => {
    const { routes, fetchMock, user } = setUp({ more: { 'GET /api/rooms': down } })
    await user.click(await screen.findByRole('button', { name: 'More for Clean the toilet' }))
    await findMessage('alert', 'The rooms did not load. Down.')
    await user.click(button('Log it'))
    expect(sentBodies(fetchMock, 'POST', TOILET_URL)).toEqual([])

    routes['GET /api/rooms'] = { body: houseWithFloors }
    await user.click(button('Try again'))

    await user.click(await screen.findByRole('button', { name: /^Upstairs, 2 pts/ }))
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', TOILET_URL)).toEqual([{ quantity: 1, roomIds: [7] }]),
    )
  })

  it('does not hold a chore that is done in no room', async () => {
    const dishes = makeChore(12, 'Dishes')
    const { fetchMock, user } = setUp({
      chores: [dishes],
      more: {
        'GET /api/rooms': down,
        'POST /api/chores/12/logs': {
          status: 201,
          body: { log: makeLog(dishes, flatHome, []), sameDay: null },
        },
      },
    })
    await user.click(await screen.findByRole('button', { name: 'More for Dishes' }))
    await user.click(button(/^Log it, /))
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', '/api/chores/12/logs')).toHaveLength(1),
    )
  })

  it('keeps the rooms of a removed log for "Log it again"', async () => {
    const upstairs = makeLog(vacuum, houseWithFloors, [5, 6, 7], { id: 52 })
    const { routes, user } = setUp({
      path: '/history',
      more: {
        'GET /api/rooms': down,
        'GET /api/logs/page': { body: { logs: [upstairs], next: null } },
        'DELETE /api/logs/52': { status: 204, body: null },
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
    await user.click(button(/^Change Vacuum/))
    await user.click(button('Remove'))
    await user.click(button('Remove'))
    await user.click(await screen.findByRole('button', { name: 'Log it again' }))
    await findMessage('alert', 'The rooms did not load.')

    routes['GET /api/rooms'] = { body: houseWithFloors }
    await user.click(button('Try again'))

    expect(await findSheetRadio('Upstairs')).toBeChecked()
    expect(button(/^Log it, \+3.pts$/)).toBeInTheDocument()
  })
})

describe('the logs on History', () => {
  it('say where, with only the points, and keep the rooms for "Log it again"', async () => {
    const whole = makeLog(vacuum, houseWithFloors, [1, 2, 3, 4, 5, 6, 7], { id: 51 })
    const upstairs = makeLog(vacuum, houseWithFloors, [5, 6, 7], { id: 52 })
    const old = makeLog(vacuum, houseWithFloors, [], { id: 53 })
    const { fetchMock, user } = setUp({
      path: '/history',
      more: {
        'GET /api/logs/page': { body: { logs: [upstairs, whole, old], next: null } },
        'DELETE /api/logs/52': { status: 204, body: null },
      },
    })

    const link = await screen.findByRole('link', { name: /Vacuum: Whole home/ })
    expect(link).toHaveTextContent('+7 pts')
    expect(link).not.toHaveTextContent('×')

    await user.click(button('Edit list'))
    await user.click(button(/^Change Vacuum: Upstairs by Alp/))
    await user.click(button('Remove'))
    await user.click(button('Remove'))
    await findMessage('status', 'Removed Vacuum: Upstairs, -3 pts')
    await user.click(await screen.findByRole('button', { name: 'Log it again' }))
    expect(sheetRadio('Upstairs')).toBeChecked()
    await user.click(button(/^Log it, \+3.pts$/))
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', VACUUM_URL)[0].roomIds).toEqual([5, 6, 7]),
    )
  })
})

describe('the form of a chore', () => {
  async function openForm(user, name) {
    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
    await user.click(await screen.findByRole('button', { name: `Edit ${name}` }))
    return screen.findByLabelText('Name')
  }

  it('has the rooms of this home, and says what the whole home gives', async () => {
    const trash = makeChore(12, 'Trash')
    const { fetchMock, user } = setUp({
      chores: [trash],
      more: { 'PATCH /api/chores/12': { body: { chore: trash } } },
    })
    await openForm(user, 'Trash')
    const where = screen.getByLabelText('Where is it done?')
    const choices = within(where).getAllByRole('option')
    expect(choices.map((choice) => choice.textContent)).toEqual([
      'Whole home',
      'Kitchen',
      'Living room',
      'Bedroom',
      'Any bathroom',
      'Hallway',
      'Office',
      'Laundry',
      'Trash',
      'Pets',
      'Shopping',
      'Other',
    ])
    expect(screen.getByText('Each log gives 4 × 1 = 4 pts.')).toBeInTheDocument()

    await user.selectOptions(where, 'Whole home')
    expect(screen.getByText('1 pt for each room: 7 pts for the whole home.')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Points for one room'))
    await user.type(screen.getByLabelText('Points for one room'), '2')
    await user.click(button('Save'))

    await findMessage('status', 'Saved Trash. It is under Whole home now.')
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/12')).toEqual([
      { roomScope: 'home', roomKind: null, roomId: null, roomPoints: 2 },
    ])
  })

  it('says what a change does to past logs', async () => {
    const { user } = setUp()
    await openForm(user, 'Vacuum')

    expect(
      screen.getByText(
        'New points count for past logs too, but not for logs from before you added rooms. A new priority counts for all logs.',
      ),
    ).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Where is it done?'), 'Any bathroom')
    expect(screen.getByText(/^Past logs change too: each room in them/)).toBeInTheDocument()
  })

  it.each([
    ['from the whole home', { roomScope: 'home' }],
    ['from a category, after the whole home', { roomScope: 'none' }],
  ])('warns when a move to one room gives past logs other points: %s', async (_, place) => {
    const hobby = { id: 8, name: 'Hobby room', kind: null, floorId: null, inWholeHome: true }
    const home = { ...flatHome, rooms: [...flatHome.rooms, hobby] }
    const { user } = setUp({ home, chores: [{ ...vacuum, ...place }] })
    await openForm(user, 'Vacuum')
    const warning = /^Past logs change too: each room in them/
    expect(screen.queryByText(warning)).not.toBeInTheDocument()

    for (const room of ['Hobby room', 'Kitchen']) {
      await user.selectOptions(screen.getByLabelText('Where is it done?'), room)
      expect(screen.getByText(warning)).toBeInTheDocument()
    }
    // With the points that they have now, nothing changes for them.
    await user.clear(screen.getByLabelText('Points'))
    await user.type(screen.getByLabelText('Points'), '1')
    expect(screen.queryByText(warning)).not.toBeInTheDocument()
  })

  it('keeps the points for one room when it has no room any more, for its past logs', async () => {
    const { fetchMock, user } = setUp({
      more: { 'PATCH /api/chores/10': { body: { chore: vacuum } } },
    })
    await openForm(user, 'Vacuum')
    await user.selectOptions(screen.getByLabelText('Where is it done?'), 'Other')
    await user.click(button('Save'))

    await findMessage('status', 'Saved Vacuum.')
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/10')).toEqual([
      { roomScope: 'none', roomKind: null, roomId: null },
    ])
  })

  it('sends the whole place for another room of the same kind, as the chore can have moved meanwhile', async () => {
    const { fetchMock, user } = setUp({
      home: flatHome,
      more: { 'PATCH /api/chores/11': { body: { chore: toilet } } },
    })
    await openForm(user, 'Clean the toilet')
    await user.selectOptions(screen.getByLabelText('Where is it done?'), 'Kitchen')
    await user.click(button('Save'))

    await findMessage('status', /^Saved Clean the toilet/)
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/11')).toEqual([
      { roomScope: 'kind', roomKind: 'kitchen', roomId: null, roomPoints: null },
    ])
  })

  it('sends the whole place for another category, as the chore can have moved to a room meanwhile', async () => {
    const trash = makeChore(12, 'Trash')
    const { fetchMock, user } = setUp({
      chores: [trash],
      more: {
        'PATCH /api/chores/12': { body: { chore: trash } },
        'GET /api/categories': { body: { categories: [{ id: 2, name: 'Garden' }] } },
      },
    })
    await openForm(user, 'Trash')
    await user.selectOptions(screen.getByLabelText('Where is it done?'), 'Garden')
    await user.click(button('Save'))

    await findMessage('status', /^Saved Trash/)
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/12')).toEqual([
      { categoryId: 2, roomScope: 'none', roomKind: null, roomId: null },
    ])
  })

  it('takes a room of your own, and offers no category with the name of a room', async () => {
    const hobby = { id: 8, name: 'Hobby room', kind: null, floorId: null, inWholeHome: true }
    const { fetchMock, user } = setUp({
      home: { ...flatHome, rooms: [...flatHome.rooms, hobby] },
      more: {
        'PATCH /api/chores/11': { body: { chore: toilet } },
        'GET /api/categories': {
          body: {
            categories: [
              { id: 1, name: 'Bathroom' },
              { id: 2, name: 'Garden' },
            ],
          },
        },
      },
    })
    await openForm(user, 'Clean the toilet')
    const where = screen.getByLabelText('Where is it done?')
    expect(where).toHaveValue('kind bathroom')
    expect(within(where).getAllByRole('option', { name: 'Bathroom' })).toHaveLength(1)
    expect(within(where).getByRole('option', { name: 'Garden' })).toBeInTheDocument()

    await user.selectOptions(where, 'Hobby room')
    await user.click(button('Save'))
    await findMessage('status', 'Saved Clean the toilet. It is under Hobby room now.')
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/11')).toEqual([
      { roomScope: 'room', roomId: 8, roomKind: null, roomPoints: null },
    ])
  })

  const garden = { id: 9, name: 'Garden', kind: null, floorId: null, inWholeHome: true }
  const GONE = 'That room is not in this home any more.'
  const refused = { status: 400, body: { error: GONE } }

  it('asks for another place when the room of a new chore is gone, and keeps the rest', async () => {
    const weed = makeChore(12, 'Weed')
    const { routes, fetchMock, user } = setUp({
      home: { ...flatHome, rooms: [...flatHome.rooms, garden] },
      more: { 'POST /api/chores': refused },
    })
    await user.click(await screen.findByRole('button', { name: 'Add a chore' }))
    await user.type(screen.getByLabelText('Name'), 'Weed')
    await user.type(screen.getByLabelText('Points'), '3')
    const where = screen.getByLabelText('Where is it done?')
    await user.selectOptions(where, 'Garden')
    routes['GET /api/rooms'] = { body: flatHome }
    await user.click(button('Add chore'))

    await waitFor(() => expect(where).toHaveDisplayValue('Pick a place'))
    expect(where).toHaveAccessibleDescription(GONE)
    expect(screen.getAllByText(GONE)).toHaveLength(1)
    expect(within(where).queryByRole('option', { name: 'Garden' })).not.toBeInTheDocument()
    await user.click(button('Add chore'))
    expect(where).toHaveFocus()
    expect(where).toHaveAccessibleDescription('Pick where it is done.')
    expect(sentBodies(fetchMock, 'POST', '/api/chores')).toHaveLength(1)

    routes['POST /api/chores'] = { status: 201, body: { chore: weed } }
    await user.selectOptions(where, 'Kitchen')
    expect(where).not.toHaveAccessibleDescription()
    await user.click(button('Add chore'))
    await findMessage('status', 'Added Weed.')
    expect(sentBodies(fetchMock, 'POST', '/api/chores')[1]).toMatchObject({
      name: 'Weed',
      basePoints: 3,
      roomScope: 'kind',
      roomKind: 'kitchen',
    })
  })

  it('asks for another place when the new room of an old chore is gone, also with no rooms left', async () => {
    const { routes, fetchMock, user } = setUp({
      home: { ...flatHome, rooms: [garden] },
      more: { 'PATCH /api/chores/11': refused },
    })
    await openForm(user, 'Clean the toilet')
    const where = screen.getByLabelText('Where is it done?')
    await user.selectOptions(where, 'Garden')
    routes['GET /api/rooms'] = { body: { floors: [], rooms: [] } }
    await user.click(button('Save'))

    await waitFor(() => expect(where).toHaveDisplayValue('Pick a place'))
    expect(where).toHaveAccessibleDescription(GONE)
    routes['PATCH /api/chores/11'] = { body: { chore: toilet } }
    await user.selectOptions(where, 'Other')
    await user.click(button('Save'))
    await findMessage('status', 'Saved Clean the toilet.')
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/11')[1]).toMatchObject({ roomScope: 'none' })
  })

  it('has "Bathroom" once when the own room of the chore is the only bathroom now', async () => {
    const { user } = setUp({
      home: { floors: [], rooms: [{ ...garden, name: 'Bathroom', kind: 'bathroom' }] },
      chores: [makeChore(12, 'Scrub', { roomScope: 'room', roomId: 9 })],
    })
    await openForm(user, 'Scrub')
    const where = screen.getByLabelText('Where is it done?')
    expect(where).toHaveDisplayValue('Bathroom')
    expect(within(where).getAllByRole('option', { name: 'Bathroom' })).toHaveLength(1)
  })

  it('counts a name on its list for one room', async () => {
    const mop = {
      ...vacuum,
      id: 13,
      name: 'Mop',
      hasOptions: true,
      membersAddOptions: true,
      options: [{ id: 5, label: 'Wet', points: 4, followsPoints: true, isActive: true }],
    }
    const { user } = setUp({ chores: [mop] })
    await openForm(user, 'Mop')
    await user.click(button('Change the names'))
    await user.click(await screen.findByRole('button', { name: 'Edit Wet' }))

    expect(await screen.findByText('Each room gives 1 × 1 (priority) = 1 pt.')).toBeInTheDocument()
  })

  it('asks for no logs to change the names', async () => {
    const mine = makeLog(vacuum, houseWithFloors, [1, 2], { doneAt: YESTERDAY })
    const mop = {
      ...vacuum,
      hasOptions: true,
      membersAddOptions: true,
      options: [{ id: 5, label: 'Wet', points: 4, followsPoints: true, isActive: true }],
      lastByRoom: lastIn(mine),
    }
    const { fetchMock, user } = setUp({ chores: [mop] })
    await openForm(user, 'Vacuum')
    await user.click(button('Change the names'))
    await screen.findByRole('button', { name: 'Edit Wet' })

    expect(fetchMock.mock.calls.map(([url]) => url)).not.toContain(VACUUM_URL)
  })

  it('can make it a chore of one kind of room, or of none', async () => {
    const { fetchMock, user } = setUp({
      more: { 'PATCH /api/chores/10': { body: { chore: vacuum } } },
    })
    await openForm(user, 'Vacuum')
    await user.selectOptions(screen.getByLabelText('Where is it done?'), 'Any bathroom')
    expect(screen.getByText('Each bathroom gives 4 × 1 = 4 pts.')).toBeInTheDocument()
    await user.click(button('Save'))

    await findMessage('status', 'Saved Vacuum.')
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/10')).toEqual([
      { roomScope: 'kind', roomKind: 'bathroom', roomId: null, roomPoints: null },
    ])
  })
})

describe('a home without rooms', () => {
  it('says nothing about them, also for a chore that has a place', async () => {
    const noRooms = { floors: [], rooms: [] }
    const { fetchMock, user } = setUp({ home: noRooms })
    await screen.findByText('4 pts')

    await user.click(button('More for Vacuum'))
    expect(screen.queryByRole('radio', { name: 'Whole home' })).not.toBeInTheDocument()
    await user.click(button(/^Log it, \+4.pts$/))
    await findMessage('status', 'Logged Vacuum, +4 pts')
    expect(sentBodies(fetchMock, 'POST', VACUUM_URL)).toEqual([{ quantity: 1 }])

    await user.click(button('Edit list'))
    await user.click(await screen.findByRole('button', { name: 'Edit Vacuum' }))
    await screen.findByLabelText('Points')
    const where = screen.getByLabelText('Where is it done?')
    expect(within(where).queryByRole('option', { name: 'Whole home' })).not.toBeInTheDocument()
    expect(where).toHaveValue('other')
  })
})
