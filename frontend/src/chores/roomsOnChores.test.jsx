// The row of places over the chores: what shows under a pick, and what one tap there logs.
// And what the app says about a chore that was done in only some of its rooms.
// Through the whole app with a fake API.

import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'
import { flatHome, houseWithFloors } from '../test/homes'

const owner = { ...alpInFlat, role: 'owner' }
const HOUR = 60 * 60 * 1000
const daysAgo = (days) => new Date(Date.now() - days * 24 * HOUR).toISOString()

const chore = (id, name, fields) => ({
  id,
  name,
  basePoints: 1,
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
const inKind = (roomKind) => ({ roomScope: 'kind', roomKind })
const inGroup = (id, name) => ({ category: { id, name, picture: null } })
const lastIn = (roomId, completedAt, username = 'Linn', others = []) => ({
  roomId,
  completedAt,
  userId: username === 'Alp' ? 1 : 2,
  username,
  others,
})

const vacuum = chore(10, 'Vacuum', { roomScope: 'home', basePoints: 4, roomPoints: 1 })
const toilet = chore(11, 'Clean the toilet', { ...inKind('bathroom'), basePoints: 2 })
const dishes = chore(12, 'Dishes', { ...inKind('kitchen'), ...inGroup(1, 'Kitchen') })
const plants = chore(13, 'Water the plants', { roomScope: 'room', roomId: 6 })
const car = chore(14, 'Wash the car', inGroup(2, 'Car'))
const wash = chore(15, 'Start a wash', inGroup(3, 'Laundry'))
const food = chore(16, 'Buy food', inGroup(4, 'Shopping'))
const lamp = chore(17, 'Fix a lamp')
const allChores = [lamp, car, food, wash, plants, dishes, toilet, vacuum]

function setUp({ home = houseWithFloors, tasks = allChores, more = {} } = {}) {
  markLogin()
  const routes = {
    'GET /api/auth/me': { body: { user: owner } },
    'GET /api/tasks': { body: { tasks } },
    'GET /api/rooms': { body: home },
    ...more,
  }
  for (const task of tasks) {
    routes[`POST /api/tasks/${task.id}/complete`] = ({ body }) => logAnswer(task, home, body)
  }
  const fetchMock = mockApi(routes)
  renderApp('/')
  return { routes, fetchMock, user: userEvent.setup() }
}

function logAnswer(task, home, body) {
  const { roomIds = [] } = JSON.parse(body)
  const rooms = home.rooms
    .filter(({ id }) => roomIds.includes(id))
    .map(({ id, name, floorId }) => ({
      id,
      name,
      floorName: home.floors.find((floor) => floor.id === floorId)?.name ?? null,
    }))
  const now = new Date().toISOString()
  const completion = {
    id: 50,
    task,
    user: { id: 1, username: 'Alp', color: 'blue' },
    option: null,
    quantity: 1,
    comment: null,
    completedAt: now,
    createdAt: now,
    rooms,
    pointsEarned: (task.roomPoints ?? task.basePoints) * Math.max(rooms.length, 1),
  }
  return { status: 201, body: { completion, sameDay: null } }
}

const button = (name) => screen.getByRole('button', { name })
const choices = (group) =>
  within(screen.getByRole('group', { name: group }))
    .getAllByRole('radio')
    .map((radio) => radio.closest('label').textContent)
const words = () =>
  within(screen.getByRole('group', { name: 'Show a floor' })).getAllByRole('button')
const markedWord = () => words().find((word) => word.getAttribute('aria-current') === 'true')
const pickedRoom = () => screen.queryByRole('radio', { checked: true })
const pick = async (user, name) => user.click(await screen.findByRole('radio', { name }))
const showFloor = async (user, name) => user.click(await screen.findByRole('button', { name }))
const headings = () => screen.getAllByRole('heading', { level: 2 }).map((one) => one.textContent)
const row = (name) => screen.getByRole('link', { name: new RegExp(`^${name}`) })

describe('the row over the chores', () => {
  it('has the rooms of each floor, then what belongs to no room', async () => {
    setUp()
    await screen.findByRole('radio', { name: 'Upstairs office' })

    expect(words().map((word) => word.textContent)).toEqual([
      'All',
      'Downstairs',
      'Upstairs',
      'Other',
    ])
    expect(choices('Show chores')).toEqual([
      'Kitchen',
      'Living room',
      'Hallway',
      'Bathroom',
      'Bedroom',
      'Office',
      'Bathroom',
      'Whole home',
      'Laundry',
      'Shopping',
      'Car',
      'Other',
      'Not done in a while',
    ])
    expect(markedWord()).toHaveTextContent('All')
    expect(pickedRoom()).toBeNull()
    // For a screen reader the room has its floor.
    expect(screen.getByRole('radio', { name: 'Upstairs bathroom' })).toBeInTheDocument()
  })

  it('shows a whole floor with a tap on its word, by room, and only its rooms in the row', async () => {
    const { user } = setUp()
    await screen.findByRole('radio', { name: 'Upstairs office' })
    await user.click(button('Upstairs'))

    expect(headings()).toEqual(['Upstairs'])
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(['Bedroom', 'Office', 'Bathroom'])
    expect(screen.queryByRole('button', { name: 'Log Dishes' })).not.toBeInTheDocument()
    expect(choices('Show chores')).toEqual(['Bedroom', 'Office', 'Bathroom'])
    expect(markedWord()).toHaveTextContent('Upstairs')
    expect(button('Upstairs')).toHaveFocus()
    expect(pickedRoom()).toBeNull()
  })

  it('leaves "All" on under a picked room, with every room in the row, and a second tap undoes it', async () => {
    const { user } = setUp()
    await pick(user, 'Downstairs kitchen')
    expect(headings()[0]).toBe('Downstairs kitchen')
    expect(markedWord()).toHaveTextContent('All')
    expect(choices('Show chores')).toHaveLength(13)
    expect(pickedRoom()).toHaveAccessibleName('Downstairs kitchen')

    // A room of another floor is one tap away.
    await pick(user, 'Upstairs office')
    expect(headings()[0]).toBe('Upstairs office')
    expect(markedWord()).toHaveTextContent('All')

    await pick(user, 'Upstairs office')
    expect(headings()).toEqual(expect.arrayContaining(['Downstairs', 'Upstairs']))
    expect(markedWord()).toHaveTextContent('All')
    expect(pickedRoom()).toBeNull()

    await pick(user, 'Upstairs office')
    await user.click(button('All'))
    expect(headings()).toContain('Downstairs')
    expect(pickedRoom()).toBeNull()
  })

  it('goes from "All" to a floor with a tap on its word, also from a room under "All"', async () => {
    const { user } = setUp()
    await pick(user, 'Downstairs kitchen')
    await user.click(button('Upstairs'))
    expect(headings()).toEqual(['Upstairs'])
    await pick(user, 'Upstairs office')
    expect(markedWord()).toHaveTextContent('Upstairs')
    expect(choices('Show chores')).toEqual(['Bedroom', 'Office', 'Bathroom'])
  })

  it('holds the row still for a tap under "All", but brings a room of the arrow keys into sight', async () => {
    const { user } = setUp()
    const office = await screen.findByRole('radio', { name: 'Upstairs office' })
    const scrollRow = vi.spyOn(office.closest('.choice-row'), 'scrollTo')
    await user.click(office.closest('label'))
    await user.click(office.closest('label'))
    await user.click(office.closest('label'))
    expect(pickedRoom()).toBe(office)
    expect(scrollRow).not.toHaveBeenCalled()

    await user.keyboard('{ArrowRight}')
    expect(pickedRoom()).toHaveAccessibleName('Upstairs bathroom')
    expect(scrollRow).toHaveBeenCalled()
  })

  it('keeps the floor marked over a picked room, and a tap on the floor shows all of it again', async () => {
    const { user } = setUp()
    await showFloor(user, 'Upstairs')
    await pick(user, 'Upstairs office')
    expect(headings()[0]).toBe('Upstairs office')
    expect(markedWord()).toHaveTextContent('Upstairs')
    expect(choices('Show chores')).toEqual(['Bedroom', 'Office', 'Bathroom'])
    expect(pickedRoom()).toHaveAccessibleName('Upstairs office')

    await user.click(button('Upstairs'))
    expect(headings()).toEqual(['Upstairs'])
    expect(pickedRoom()).toBeNull()

    await user.click(button('All'))
    expect(headings()).toContain('Downstairs')
    expect(choices('Show chores')).toHaveLength(13)
    expect(button('All')).toHaveFocus()
  })

  it('takes a room off with a second tap, and its floor shows again', async () => {
    const { user } = setUp()
    await showFloor(user, 'Upstairs')
    await pick(user, 'Upstairs office')
    await pick(user, 'Upstairs office')
    expect(headings()).toEqual(['Upstairs'])
    expect(markedWord()).toHaveTextContent('Upstairs')
    expect(pickedRoom()).toBeNull()

    await pick(user, 'Upstairs office')
    expect(headings()[0]).toBe('Upstairs office')
  })

  it.each([
    ['Upstairs', ['Upstairs']],
    ['All', ['Whole home', 'Downstairs', 'Upstairs', 'Everything else']],
  ])('takes a room under "%s" off with Space too, and the focus stays on it', async (word, all) => {
    const { user } = setUp()
    await showFloor(user, word)
    await pick(user, 'Upstairs office')
    await user.keyboard(' ')
    expect(headings()).toEqual(all)
    expect(markedWord()).toHaveTextContent(word)
    expect(pickedRoom()).toBeNull()
    expect(screen.getByRole('radio', { name: 'Upstairs office' })).toHaveFocus()

    await user.keyboard(' ')
    expect(pickedRoom()).toHaveAccessibleName('Upstairs office')
  })

  it('goes back to "All" with a second tap on a room, in a home with one floor', async () => {
    const { user } = setUp({ home: flatHome })
    await pick(user, 'Bathroom')
    await pick(user, 'Bathroom')
    expect(pickedRoom()).toHaveAccessibleName('All')
    expect(headings()).toContain('Kitchen')

    await pick(user, 'All')
    expect(pickedRoom()).toHaveAccessibleName('All')
  })

  it('shows all that is on no floor with "Other", and "Not done in a while" is in its row', async () => {
    const { user } = setUp()
    await screen.findByRole('radio', { name: 'Upstairs office' })
    await user.click(button('Other'))
    expect(headings()).toEqual(['Whole home', 'Laundry', 'Shopping', 'Car', 'Other'])

    await pick(user, 'Not done in a while')
    expect(markedWord()).toHaveTextContent('Other')
    expect(screen.getByRole('radio', { name: 'Not done in a while' })).toBeChecked()

    await user.click(button('All'))
    await pick(user, 'Not done in a while')
    expect(markedWord()).toHaveTextContent('All')
    expect(screen.getByRole('radio', { name: 'Not done in a while' })).toBeChecked()
  })

  it('logs a chore of a picked floor in the room that it stands under', async () => {
    const { fetchMock, user } = setUp()
    await screen.findByRole('radio', { name: 'Upstairs office' })
    await user.click(button('Upstairs'))
    await user.click(button(/^Log Clean the toilet/))
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toEqual([{ roomIds: [7] }])
    await screen.findByRole('button', { name: /^Undo/ })
    expect(markedWord()).toHaveTextContent('Upstairs')
  })

  it('has only the rooms in a home with one floor, and no words over it', async () => {
    const { user } = setUp({ home: flatHome })
    await pick(user, 'Bathroom')

    expect(choices('Show chores').slice(0, 5)).toEqual([
      'All',
      'Kitchen',
      'Bathroom',
      'Balcony',
      'Whole home',
    ])
    expect(screen.queryByRole('group', { name: 'Show a floor' })).not.toBeInTheDocument()
    expect(headings()).toEqual(['Bathroom'])
  })

  it('has the categories in a home without rooms', async () => {
    setUp({ home: { floors: [], rooms: [] }, tasks: [dishes, car, lamp] })
    await screen.findByRole('radio', { name: 'Car' })
    expect(choices('Show chores')).toEqual([
      'All',
      'Kitchen',
      'Car',
      'Other',
      'Not done in a while',
    ])
  })

  it('works with the arrow keys, and the focus stays on the pick', async () => {
    const { user } = setUp({ home: flatHome })
    const all = await screen.findByRole('radio', { name: 'All' })
    act(() => all.focus())
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: 'Kitchen' })).toHaveFocus()
    expect(headings()[0]).toBe('Kitchen')
  })

  it('goes from room to room of a floor with the arrow keys', async () => {
    const { user } = setUp()
    await showFloor(user, 'Upstairs')
    await pick(user, 'Upstairs office')
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: 'Upstairs bathroom' })).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(headings()[0]).toBe('Upstairs bedroom')
  })

  it('asks the API for nothing when a person taps from room to room', async () => {
    const { fetchMock, user } = setUp()
    await screen.findByRole('radio', { name: 'Downstairs kitchen' })
    const before = fetchMock.mock.calls.length
    await pick(user, 'Downstairs kitchen')
    await user.click(button('Upstairs'))
    await pick(user, 'Upstairs office')
    await user.click(button('All'))
    expect(fetchMock.mock.calls).toHaveLength(before)
  })

  it('opens on All again after another tab, so no forgotten pick hides chores', async () => {
    const { user } = setUp()
    await pick(user, 'Downstairs kitchen')
    await user.click(screen.getByRole('link', { name: 'People' }))
    await screen.findByRole('heading', { level: 1, name: 'People' })
    await user.click(screen.getByRole('link', { name: 'Chores' }))
    await screen.findByRole('radio', { name: 'Upstairs office' })
    expect(markedWord()).toHaveTextContent('All')
    expect(headings()).toContain('Upstairs')
  })

  it('has the same room under "All" again after Back', async () => {
    const { user } = setUp({ more: { 'GET /api/tasks/10/stats': { status: 500, body: {} } } })
    await pick(user, 'Upstairs office')
    await user.click(row('Vacuum'))
    await waitFor(() => expect(pickedRoom()).toBeNull())
    await user.click(await screen.findByRole('link', { name: 'Back to Chores' }))
    await waitFor(() => expect(pickedRoom()).toHaveAccessibleName('Upstairs office'))
    expect(markedWord()).toHaveTextContent('All')
  })

  it('shows all chores again when the picked room is gone', async () => {
    const { routes, user } = setUp()
    await pick(user, 'Upstairs office')
    const rooms = houseWithFloors.rooms.filter(({ name }) => name !== 'Office')
    routes['GET /api/rooms'] = { body: { ...houseWithFloors, rooms } }
    await user.click(button('Log Vacuum'))
    await user.click(screen.getByRole('link', { name: 'Chores' }))

    await waitFor(() => expect(markedWord()).toHaveTextContent('All'))
    expect(headings()).toContain('Whole home')
  })

  it('waits for the rooms, so no row moves when they come', async () => {
    let sendRooms
    const rooms = new Promise((resolve) => {
      sendRooms = () => resolve({ body: houseWithFloors })
    })
    setUp({ more: { 'GET /api/rooms': () => rooms } })
    await screen.findByText('Points', { selector: 'span' })
    expect(screen.queryByRole('button', { name: 'Log Vacuum' })).not.toBeInTheDocument()
    sendRooms()
    await screen.findByRole('button', { name: 'Log Vacuum' })
    expect(headings()[0]).toBe('Whole home')
  })
})

it('keeps an open log sheet when the rooms change under it, and moves the row after it', async () => {
  const { routes, user } = setUp({ more: { 'GET /api/rooms': { status: 500, body: {} } } })
  await user.click(await screen.findByRole('button', { name: 'More for Vacuum' }))
  routes['GET /api/rooms'] = { body: houseWithFloors }
  await user.click(await screen.findByRole('button', { name: 'Try again' }))
  const sheet = screen.getByRole('dialog')
  expect(await within(sheet).findByRole('radio', { name: 'Upstairs' })).toBeInTheDocument()
  await user.click(within(sheet).getByRole('button', { name: 'Close' }))
  expect(await screen.findByRole('heading', { name: 'Whole home' })).toBeInTheDocument()
})

describe('all chores', () => {
  it('stand by floor: the whole home, each floor with its rooms, then the groups', async () => {
    setUp()
    await screen.findByRole('heading', { name: 'Whole home' })
    expect(headings()).toEqual(['Whole home', 'Downstairs', 'Upstairs', 'Everything else'])
    const smaller = screen.getAllByRole('heading', { level: 3 }).map((one) => one.textContent)
    expect(smaller).toEqual([
      'Kitchen',
      'Living room',
      'Hallway',
      'Bathroom',
      'Bedroom',
      'Office',
      'Bathroom',
      'Laundry',
      'Shopping',
      'Car',
      'Other',
    ])
    // The toilet is there for each bathroom, and Vacuum for the whole home and for each of 7 rooms.
    expect(screen.getAllByRole('button', { name: /^Log Clean the toilet/ })).toHaveLength(2)
    expect(screen.getAllByRole('button', { name: /^Log Vacuum/ })).toHaveLength(8)
  })

  it('keep the side of their room on a wide window when edit mode starts', async () => {
    const user = userEvent.setup()
    const withEmptyGroup = [{ id: 9, name: 'Balcony plants', picture: null }]
    setUp({ more: { 'GET /api/categories': { body: { categories: withEmptyGroup } } } })
    await screen.findByRole('heading', { name: 'Downstairs' })
    const sides = () =>
      [...document.querySelectorAll('[data-place]')]
        .filter(({ dataset }) => !['home', '9'].includes(dataset.place))
        .map(({ dataset }) => `${dataset.place} ${dataset.side}`)
        .toSorted()
    const inTheList = sides()
    await user.click(screen.getByRole('button', { name: 'Edit list' }))
    await screen.findByRole('button', { name: 'Add a chore to Balcony plants' })
    expect(sides()).toEqual(inTheList)
  })

  it('have only the rooms in a home with one floor', async () => {
    setUp({ home: flatHome })
    await screen.findByRole('heading', { name: 'Whole home' })
    expect(headings()).toEqual([
      'Whole home',
      'Kitchen',
      'Bathroom',
      'Balcony',
      'Laundry',
      'Shopping',
      'Car',
      'Other',
    ])
    expect(button('Log Clean the toilet')).toBeInTheDocument()
  })

  it('log the bathroom that they stand under with one tap, and only that row fills', async () => {
    const { fetchMock, user } = setUp()
    await user.click(
      await screen.findByRole('button', { name: 'Log Clean the toilet: Upstairs bathroom' }),
    )

    await findMessage('status', 'Logged Clean the toilet: Upstairs bathroom, +2 pts')
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toEqual([{ roomIds: [7] }])
    expect(button('Undo Clean the toilet: Upstairs bathroom')).toBeInTheDocument()
    expect(button('More for Clean the toilet: Downstairs bathroom')).toBeInTheDocument()
  })

  it('log one bathroom right after the other, with no pause between them', async () => {
    const { fetchMock, user } = setUp()
    await user.click(
      await screen.findByRole('button', { name: 'Log Clean the toilet: Upstairs bathroom' }),
    )
    await screen.findByRole('button', { name: 'Undo Clean the toilet: Upstairs bathroom' })
    await user.click(button('Log Clean the toilet: Downstairs bathroom'))
    await screen.findByRole('button', { name: 'Undo Clean the toilet: Downstairs bathroom' })
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toEqual([
      { roomIds: [7] },
      { roomIds: [4] },
    ])
  })

  it('fill no other row while a log is on its way', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/11/complete'] = () => new Promise(() => {})
    await user.click(
      await screen.findByRole('button', { name: 'Log Clean the toilet: Upstairs bathroom' }),
    )
    expect(button('Log Clean the toilet: Upstairs bathroom')).toHaveClass('button-check-done')
    expect(button('Log Clean the toilet: Downstairs bathroom')).not.toHaveClass('button-check-done')
  })

  it('say who did it today in that bathroom, and nothing of another day', async () => {
    const lastByRoom = [lastIn(4, daysAgo(3)), lastIn(7, new Date().toISOString())]
    setUp({ tasks: [vacuum, { ...toilet, lastByRoom }] })
    await screen.findByRole('heading', { name: 'Upstairs' })
    const [downstairs, upstairs] = screen.getAllByRole('link', { name: /^Clean the toilet/ })
    expect(downstairs).not.toHaveTextContent('Linn')
    expect(upstairs).toHaveTextContent(/done here today by Linn, \d/)
  })

  it('say everybody of that day, you first', async () => {
    const kim = { userId: 3, username: 'Kim' }
    const you = { userId: 1, username: 'Alp' }
    const lastByRoom = [
      lastIn(4, daysAgo(7), 'Linn', [kim, you]),
      lastIn(7, new Date().toISOString(), 'Linn', [you]),
    ]
    const { user } = setUp({ tasks: [vacuum, { ...toilet, lastByRoom }] })
    await screen.findByRole('heading', { name: 'Upstairs' })
    const [, upstairs] = screen.getAllByRole('link', { name: /^Clean the toilet/ })
    expect(upstairs).toHaveTextContent(/done here today by You, Linn$/)

    await user.click(button('Downstairs'))
    await pick(user, 'Downstairs bathroom')
    expect(button(/^Log Clean the toilet/)).toHaveAccessibleDescription(
      /last done here by You, Linn, Kim ?, 7 days ago$/,
    )
  })

  it('stand once in a search, and there the toilet asks for the bathroom', async () => {
    const { user } = setUp()
    await user.click(await screen.findByRole('button', { name: 'Search chores' }))
    await user.keyboard('toilet')
    await user.click(button('Log Clean the toilet'))
    expect(screen.getByText('Which bathroom?')).toBeInTheDocument()
  })

  it('ask for the bathroom in "Your usual"', async () => {
    const logs = [1, 2, 3].map((day) => ({
      id: day,
      task: toilet,
      user: { id: 1, username: 'Alp', color: 'blue' },
      completedAt: daysAgo(day),
      quantity: 1,
    }))
    const { user } = setUp({
      more: { 'GET /api/completions?days=30': { body: { completions: logs } } },
    })
    await screen.findByRole('heading', { name: /^(Your usual|Usual at home)$/ })
    await user.click(button('Log Clean the toilet'))
    expect(screen.getByText('Which bathroom?')).toBeInTheDocument()
  })

  it('stand in their category when the home has no such room any more', async () => {
    setUp({ home: { ...flatHome, rooms: [flatHome.rooms[1]] } })
    await screen.findByRole('heading', { name: 'Whole home' })
    // The dishes under their category, and the plants of the office under "Other".
    expect(headings()).toEqual([
      'Whole home',
      'Bathroom',
      'Laundry',
      'Shopping',
      'Car',
      'Kitchen',
      'Other',
    ])
  })

  it('are where a search looks, also from a room and by the name of a room', async () => {
    const { user } = setUp()
    await pick(user, 'Downstairs kitchen')
    await user.click(button('Search chores'))
    await user.keyboard('bathroom')
    expect(screen.getAllByRole('button', { name: /^Log / })).toHaveLength(1)
    expect(button('Log Clean the toilet')).toBeInTheDocument()
  })
})

describe('the chores of the whole home, under each room', () => {
  const inRoom = (words) => new RegExp(`^(Log|Undo) Vacuum: ${words}$`)
  const checkOf = (words) => screen.getByRole('button', { name: inRoom(words) })
  const smallRow = (words) => checkOf(words).closest('li')
  const loseConnection = (routes) => {
    routes['POST /api/tasks/10/complete'] = () => {
      throw new TypeError('Failed to fetch')
    }
  }

  it('log only that room with one tap, and Undo takes the place of the check', async () => {
    const { fetchMock, user } = setUp({
      more: { 'DELETE /api/completions/50': { status: 204, body: null } },
    })
    await user.click(await screen.findByRole('button', { name: 'Log Vacuum: Upstairs office' }))
    await findMessage('status', 'Logged Vacuum: Upstairs office, +1 pt')
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toEqual([{ roomIds: [6] }])

    const undo = button('Undo Vacuum: Upstairs office')
    expect(undo).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Log Vacuum: Upstairs office' })).toBeNull()
    expect(screen.getAllByRole('button', { name: /^Undo/ })).toHaveLength(1)
    expect(within(smallRow('Upstairs office')).getByText('+1')).toBeInTheDocument()

    // A quick second tap is still the one of the log.
    await user.click(undo)
    expect(undo).toBeInTheDocument()
    await waitFor(
      async () => {
        await new Promise((resolve) => setTimeout(resolve, 1050))
        await user.click(undo)
        await findMessage('status', 'Removed Vacuum: Upstairs office, -1 pt')
      },
      { timeout: 4000 },
    )
    expect(button('Log Vacuum: Upstairs office')).toHaveFocus()
  })

  it('fill only the check of the tapped room while the log is on its way', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = () => new Promise(() => {})
    await user.click(await screen.findByRole('button', { name: 'Log Vacuum: Downstairs kitchen' }))
    expect(document.querySelectorAll('.button-check-done')).toHaveLength(1)
    expect(checkOf('Downstairs kitchen')).toHaveClass('button-check-done')
  })

  it('fill none of the rooms while a log of the whole home is on its way', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = () => new Promise(() => {})
    await user.click(await screen.findByRole('button', { name: 'Log Vacuum' }))
    expect(document.querySelectorAll('.button-check-done')).toHaveLength(1)
    expect(button('Log Vacuum')).toHaveClass('button-check-done')
  })

  it('say when each room was done last, or who did it today', async () => {
    const now = new Date().toISOString()
    const lastByRoom = [lastIn(1, now), lastIn(2, now, 'Alp'), lastIn(5, daysAgo(3))]
    lastByRoom.push(lastIn(7, now, 'Linn', [{ userId: 1, username: 'Alp' }]))
    setUp({ tasks: [{ ...vacuum, lastByRoom }, lamp] })
    await screen.findByRole('heading', { name: 'Upstairs' })
    expect(checkOf('Downstairs kitchen')).toHaveAccessibleDescription(
      /^done here today by Linn ?, \d/,
    )
    expect(checkOf('Downstairs living room')).toHaveAccessibleDescription(/today by You/)
    expect(checkOf('Upstairs bedroom')).toHaveAccessibleDescription('1 pt, 3 days ago')
    expect(checkOf('Upstairs office')).toHaveAccessibleDescription('1 pt')
    expect(checkOf('Upstairs bathroom')).toHaveAccessibleDescription('done here today by You, Linn')
    // The whole home still counts its rooms.
    expect(row('Vacuum')).toHaveTextContent(/3 of 7 rooms today$/)
  })

  it('have no points when the household shows none', async () => {
    const group = { ...owner.group, pointsHidden: true }
    const lastByRoom = [lastIn(5, daysAgo(3))]
    setUp({
      tasks: [{ ...vacuum, lastByRoom }, lamp],
      more: { 'GET /api/auth/me': { body: { user: { ...owner, group } } } },
    })
    await screen.findByRole('heading', { name: 'Upstairs' })
    expect(checkOf('Upstairs bedroom')).toHaveAccessibleDescription('3 days ago')
    expect(checkOf('Upstairs office')).toHaveAccessibleDescription('Never logged')
  })

  it('ask what it was when the chore has a list, for that room', async () => {
    const wipe = chore(30, 'Wipe', {
      roomScope: 'home',
      roomPoints: 1,
      hasOptions: true,
      options: [{ id: 1, label: 'Shelves', points: 1, isActive: true, followsPoints: true }],
    })
    const { fetchMock, user } = setUp({ tasks: [wipe, lamp] })
    await user.click(await screen.findByRole('button', { name: 'Log Wipe: Upstairs bedroom' }))
    const sheet = within(screen.getByRole('dialog'))
    await user.click(sheet.getByRole('button', { name: /^Shelves/ }))
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', '/api/tasks/30/complete')).toMatchObject([
        { roomIds: [5], selectedOptionId: 1 },
      ]),
    )
  })

  it('say "Not logged" only under the tapped room, and another one says where it is for', async () => {
    const { routes, fetchMock, user } = setUp()
    const works = routes['POST /api/tasks/10/complete']
    loseConnection(routes)
    await user.click(await screen.findByRole('button', { name: 'Log Vacuum: Upstairs office' }))
    await findMessage('alert', 'Not logged')
    expect(screen.getAllByText(/Not logged/)).toHaveLength(1)
    expect(within(smallRow('Upstairs office')).getByText(/Not logged/)).toBeInTheDocument()

    await user.click(button('Log Vacuum: Upstairs bedroom'))
    expect(within(smallRow('Upstairs bedroom')).getByText(/Not logged/)).toHaveTextContent(
      'It is for: Upstairs office.',
    )
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toHaveLength(1)

    routes['POST /api/tasks/10/complete'] = works
    await user.click(button('Try again Vacuum: Upstairs office'))
    await findMessage('status', 'Logged Vacuum: Upstairs office, +1 pt')
    expect(screen.queryByText(/Not logged/)).not.toBeInTheDocument()
    const sent = sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')
    expect(sent.map(({ roomIds }) => roomIds)).toEqual([[6], [6]])
  })

  it('ask the API once if a log was saved, and not once for each room', async () => {
    const { routes, fetchMock, user } = setUp()
    loseConnection(routes)
    await user.click(await screen.findByRole('button', { name: 'Log Vacuum: Upstairs office' }))
    await findMessage('alert', 'Not logged')
    const asked = () =>
      fetchMock.mock.calls.filter(([path]) => /\/tasks\/10\/complete\//.test(path)).length
    const before = asked()
    act(() => window.dispatchEvent(new Event('online')))
    await waitFor(() => expect(asked()).toBe(before + 1))
  })

  it('are not in a place outside, which says that it has no chores yet', async () => {
    const porch = { id: 8, name: 'Porch', kind: null, floorId: 1, inWholeHome: false }
    setUp({ home: { ...houseWithFloors, rooms: [...houseWithFloors.rooms, porch] } })
    const section = (await screen.findByRole('heading', { name: 'Porch' })).closest('section')
    expect(section).toHaveTextContent('No chores yet.')
    expect(within(section).queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('what belongs to no room', () => {
  it('shows alone when it is picked, each chore once in a normal row', async () => {
    const { user } = setUp()
    for (const [name, chore] of [
      ['Whole home', 'Vacuum'],
      ['Car', 'Wash the car'],
      ['Other', 'Fix a lamp'],
    ]) {
      await pick(user, name)
      expect(headings()).toEqual([name])
      expect(button(`More for ${chore}`)).toBeInTheDocument()
      expect(screen.getAllByRole('button', { name: /^Log / })).toHaveLength(1)
    }
  })

  it('has the whole home, also in a home with no other chores', async () => {
    const { user } = setUp({ tasks: [vacuum, chore(20, 'Dust', { roomScope: 'home' })] })
    await pick(user, 'Whole home')
    expect(headings()).toEqual(['Whole home'])
  })
})

describe('a picked room', () => {
  it('shows its own chores, then the ones of the whole home', async () => {
    const { user } = setUp()
    await pick(user, 'Upstairs office')
    expect(headings()).toEqual(['Upstairs office'])
    const checks = screen.getAllByRole('button', { name: /^Log / })
    expect(checks.map((one) => one.getAttribute('aria-label'))).toEqual([
      'Log Water the plants',
      'Log Vacuum',
    ])
    expect(button('More for Vacuum')).toBeInTheDocument()

    await pick(user, 'Upstairs bedroom')
    expect(headings()).toEqual(['Upstairs bedroom'])
    expect(row('Vacuum')).toHaveTextContent('1 pt')
  })

  it('has the picture that an admin picked, else the one by its name', async () => {
    const rooms = flatHome.rooms.map((room) =>
      room.name === 'Bathroom' ? { ...room, picture: 'pool' } : room,
    )
    const { user } = setUp({ home: { ...flatHome, rooms } })
    const pictureOf = (name) =>
      screen.getByRole('heading', { name }).querySelector('img').getAttribute('src')
    await screen.findByRole('heading', { name: 'Bathroom' })
    expect(pictureOf('Bathroom')).toMatch(/categories\/pool/)
    expect(pictureOf('Kitchen')).toMatch(/categories\/kitchen/)

    await pick(user, 'Bathroom')
    expect(pictureOf('Bathroom')).toMatch(/categories\/pool/)
    await pick(user, 'Balcony')
    expect(pictureOf('Balcony')).toMatch(/categories\/outdoors/)
  })

  it('says so when it has no chores', async () => {
    const { user } = setUp({ tasks: [car, lamp] })
    await pick(user, 'Upstairs office')
    expect(screen.getByText('No chores here yet.')).toBeInTheDocument()
  })

  it('offers no Vacuum in a place outside, and says that it has no chores yet', async () => {
    const outside = (id, name) => ({ id, name, kind: null, floorId: null, inWholeHome: false })
    const mow = chore(18, 'Mow the lawn', { roomScope: 'room', roomId: 8 })
    const home = {
      floors: [],
      rooms: [...flatHome.rooms, outside(8, 'Garden'), outside(9, 'Barn')],
    }
    const { user } = setUp({ home, tasks: [vacuum, mow] })

    await pick(user, 'Garden')
    expect(headings()).toEqual(['Garden'])
    expect(screen.getAllByRole('button', { name: /^Log / })).toHaveLength(1)
    await pick(user, 'Barn')
    expect(screen.getByText('No chores here yet.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log Vacuum' })).not.toBeInTheDocument()
    await pick(user, 'Balcony')
    expect(screen.getByRole('button', { name: 'Log Vacuum' })).toBeInTheDocument()
  })

  it("asks which bedroom, also with one bedroom and one kids' room", async () => {
    const room = (id, name, kind) => ({ id, name, kind, floorId: null, inWholeHome: true })
    const home = {
      floors: [],
      rooms: [room(1, 'Bedroom', 'bedroom'), room(2, "Kids' room", 'kids-room')],
    }
    const { user } = setUp({ home, tasks: [chore(19, 'Change the bed sheets', inKind('bedroom'))] })
    await screen.findByRole('heading', { name: "Kids' room" })
    expect(headings()).toEqual(['Bedroom', "Kids' room"])

    await user.click(button('Search chores'))
    await user.type(screen.getByRole('searchbox'), 'sheets')
    await user.click(screen.getByRole('button', { name: 'Log Change the bed sheets' }))
    expect(screen.getByText('Which bedroom?')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Kids' room/ })).toBeInTheDocument()
  })

  it('logs only there with one tap, says so, and Undo takes it back', async () => {
    const { fetchMock, user } = setUp({
      more: { 'DELETE /api/completions/50': { status: 204, body: null } },
    })
    await pick(user, 'Downstairs living room')
    await user.click(button('Log Vacuum'))

    await findMessage('status', /^Logged Vacuum: .*living room.*, \+1 pt$/i)
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toEqual([{ roomIds: [2] }])

    // The kitchen was not vacuumed: its check is open, and there is nothing to undo.
    await pick(user, 'Downstairs kitchen')
    expect(screen.queryByRole('button', { name: /^Undo/ })).not.toBeInTheDocument()
    await pick(user, 'Downstairs living room')
    await user.click(button('Log Vacuum'))
    await user.click(await screen.findByRole('button', { name: /^Undo/ }))
    await findMessage('status', /^Removed Vacuum: .*living room.*, -1 pt$/i)
  })

  it('says who did it last here, and nothing of another room', async () => {
    const lastByRoom = [lastIn(1, new Date().toISOString(), 'Alp'), lastIn(2, daysAgo(3), 'Linn')]
    const { user } = setUp({ tasks: [{ ...vacuum, lastByRoom }, dishes] })
    await pick(user, 'Downstairs kitchen')
    expect(row('Vacuum')).toHaveTextContent(/done here today by You, \d/)

    await pick(user, 'Downstairs living room')
    expect(row('Vacuum')).toHaveTextContent('last done here by Linn, 3 days ago')
    await pick(user, 'Downstairs hallway')
    expect(row('Vacuum')).toHaveTextContent('Never logged here')
  })

  it('stays the room of a log with no answer, also when another one shows', async () => {
    const { routes, fetchMock, user } = setUp()
    const works = routes['POST /api/tasks/10/complete']
    routes['POST /api/tasks/10/complete'] = () => {
      throw new TypeError('Failed to fetch')
    }
    await pick(user, 'Downstairs living room')
    await user.click(button('Log Vacuum'))
    expect(await findMessage('alert', 'Not logged')).not.toHaveTextContent('It is for')

    await pick(user, 'Downstairs kitchen')
    await findMessage('alert', /Not logged.* It is for: .*living room/i)
    routes['POST /api/tasks/10/complete'] = works
    await user.click(button('Try again Vacuum'))
    await findMessage('status', /^Logged Vacuum: .*living room/i)
    const sent = sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')
    expect(sent.map(({ roomIds }) => roomIds)).toEqual([[2], [2]])
  })

  it('keeps its check open after a log for another room, with Undo for that log', async () => {
    const { routes, user } = setUp()
    const works = routes['POST /api/tasks/10/complete']
    routes['POST /api/tasks/10/complete'] = () => {
      throw new TypeError('Failed to fetch')
    }
    await pick(user, 'Downstairs living room')
    await user.click(button('Log Vacuum'))
    await findMessage('alert', 'Not logged')
    await pick(user, 'Downstairs kitchen')
    routes['POST /api/tasks/10/complete'] = works
    await user.click(button('Try again Vacuum'))

    expect(await screen.findByRole('button', { name: /^Undo/ })).toBeInTheDocument()
    expect(button('Log Vacuum')).not.toHaveClass('button-check-done')
    expect(screen.queryByText('+1')).not.toBeInTheDocument()

    await pick(user, 'Downstairs living room')
    await user.click(button('Log Vacuum'))
    expect(await screen.findByText('+1')).toBeInTheDocument()
    expect(button('Log Vacuum')).toHaveClass('button-check-done')
  })
})

// A check with a name never says more than what was done.
describe('a chore that was done in some rooms today', () => {
  const now = new Date().toISOString()
  const earlier = new Date(Date.now() - 1000).toISOString()
  const all = [1, 2, 3, 4, 5, 6, 7]
  // As the API has a chore with these last logs.
  const doneIn = (task, lastByRoom) => ({
    ...task,
    lastByRoom,
    lastLoggedAt: now,
    lastLoggedBy: { id: 2, username: 'Linn' },
    peopleToday: [{ id: 2, username: 'Linn', times: lastByRoom.length }],
  })
  const inBoth = (first, second) => [lastIn(4, first), lastIn(7, second)]
  const findRow = (name) => screen.findByRole('link', { name: new RegExp(`^${name}`) })

  it('says how many of all rooms, with no name, over all people', async () => {
    const lastByRoom = [lastIn(1, now), lastIn(2, now, 'Alp'), lastIn(5, daysAgo(2))]
    setUp({ tasks: [doneIn(vacuum, lastByRoom), dishes] })
    const vacuumRow = await findRow('Vacuum')
    expect(vacuumRow).toHaveTextContent(/7 pts, 2 of 7 rooms today$/)
    expect(vacuumRow).not.toHaveTextContent(/Linn|You/)
  })

  it('has the check and the names when the whole home was done, in one log or room by room', async () => {
    const byTwo = all.map((id) => (id < 3 ? lastIn(id, now, 'Alp') : lastIn(id, earlier)))
    setUp({
      tasks: [
        doneIn(
          vacuum,
          all.map((id) => lastIn(id, now)),
        ),
        doneIn({ ...vacuum, id: 20, name: 'Mop' }, byTwo),
      ],
    })
    expect(await findRow('Vacuum')).toHaveTextContent(/7 pts, 7 rooms, done today by Linn, \d/)
    expect(await findRow('Mop')).toHaveTextContent(/done today by You, Linn$/)
  })

  it('says how often when somebody did the whole home more than once', async () => {
    const lastByRoom = all.map((id) => lastIn(id, now, 'Alp', [{ userId: 2, username: 'Linn' }]))
    const logOf = (ids) => ({ quantity: 1, completedAt: now, rooms: ids.map((id) => ({ id })) })
    const myLogsToday = [
      { ...logOf(all), id: 1 },
      { ...logOf(all), id: 2 },
      { ...logOf([4]), id: 3 },
    ]
    const othersToday = [{ ...logOf(all), id: 4, userId: 2, username: 'Linn' }]
    setUp({ tasks: [{ ...doneIn(vacuum, lastByRoom), myLogsToday, othersToday }, dishes] })

    expect(await findRow('Vacuum')).toHaveTextContent(/done today by You 2×, Linn$/)
    // One of the rooms was done once more.
    expect(button('Log Vacuum: Downstairs bathroom')).toHaveAccessibleDescription(
      'done here today by You 3×, Linn',
    )
  })

  it('counts two people with the same name apart', async () => {
    const lastByRoom = all.map((id) => lastIn(id, now, 'Linn', [{ userId: 3, username: 'Linn' }]))
    const rooms = all.map((id) => ({ id }))
    const logOf = (id, userId) => ({
      id,
      userId,
      username: 'Linn',
      quantity: 1,
      completedAt: now,
      rooms,
    })
    const othersToday = [logOf(1, 2), logOf(2, 2), logOf(3, 3)]
    setUp({ tasks: [{ ...doneIn(vacuum, lastByRoom), othersToday }, dishes] })

    expect(await findRow('Vacuum')).toHaveTextContent(/done today by Linn 2×, Linn$/)
  })

  it('does not count the balcony', async () => {
    const lastByRoom = [lastIn(1, now), lastIn(2, now), lastIn(3, now)]
    setUp({
      home: flatHome,
      tasks: [doneIn(vacuum, lastByRoom.slice(0, 2)), lamp],
    })
    expect(await findRow('Vacuum')).toHaveTextContent('done today by Linn')
    cleanup()
    setUp({ home: flatHome, tasks: [doneIn(vacuum, lastByRoom.slice(2)), lamp] })
    expect(await findRow('Vacuum')).toHaveTextContent(/2 pts, 2 rooms$/)
  })

  it('counts the bathrooms of a home with two in a search, not under one', async () => {
    const home = {
      ...houseWithFloors,
      rooms: houseWithFloors.rooms.map((room) => (room.id === 7 ? { ...room, floorId: 1 } : room)),
    }
    const { user } = setUp({ home, tasks: [doneIn(toilet, inBoth(now, daysAgo(1))), vacuum] })
    const rows = await screen.findAllByRole('link', { name: /^Clean the toilet/ })
    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveTextContent(/done here today by Linn, \d/)
    expect(rows[1]).toHaveTextContent(/2 pts$/)
    await user.click(button('Search chores'))
    await user.keyboard('toilet')
    await waitFor(() =>
      expect(row('Clean the toilet')).toHaveTextContent(/2 pts, 1 of 2 bathrooms today$/),
    )
  })

  it('says only who did it for a chore with one room, and in a home without rooms', async () => {
    setUp({ tasks: [doneIn(dishes, [lastIn(1, now)]), vacuum] })
    expect(await findRow('Dishes')).toHaveTextContent('done today by Linn')
    cleanup()
    setUp({ home: { floors: [], rooms: [] }, tasks: [doneIn(vacuum, []), lamp] })
    expect(await findRow('Vacuum')).toHaveTextContent('done today by Linn')
  })
})

describe('not done in a while', () => {
  const done = (ids, day) => ids.map((id) => lastIn(id, daysAgo(day)))
  const withLogs = (task, lastByRoom) => ({
    ...task,
    lastByRoom,
    lastLoggedAt:
      lastByRoom
        .map(({ completedAt }) => completedAt)
        .sort()
        .at(-1) ?? null,
  })
  const order = () =>
    screen.getAllByRole('button', { name: /^Log / }).map((one) => one.getAttribute('aria-label'))

  it('keeps a chore while one of its rooms waits, and one tap logs what the row says', async () => {
    const task = withLogs(vacuum, [...done([1], 1), ...done([2], 9)])
    const { routes, fetchMock, user } = setUp({ tasks: [task, lamp] })
    await pick(user, 'Not done in a while')
    expect(row('Vacuum')).toHaveTextContent(/6 pts, 6 rooms left$/)

    const after = withLogs(vacuum, done([1, 2, 3, 4, 5, 6, 7], 0))
    routes['GET /api/tasks'] = { body: { tasks: [after, lamp] } }
    await user.click(button('Log Vacuum'))
    await findMessage('status', /^Logged Vacuum: .*, \+6 pts$/)
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toEqual([
      { roomIds: [2, 3, 4, 5, 6, 7] },
    ])
    // The row stays in its place, with Undo.
    await waitFor(() => expect(row('Vacuum')).toHaveTextContent('done here today by Linn'))
    expect(button(/^Undo/)).toBeInTheDocument()
  })

  it('names the last room that waits, and has no chore that was done in every room', async () => {
    const tasks = [
      withLogs(vacuum, done([1, 2, 3, 4, 5, 6], 2)),
      withLogs({ ...vacuum, id: 20, name: 'Mop' }, done([1, 2, 3, 4, 5, 6, 7], 2)),
      withLogs(toilet, done([4], 3)),
      withLogs({ ...vacuum, id: 21, name: 'Dust' }, [
        ...done([1, 2, 3, 4, 5, 6], 1),
        ...done([7], 9),
      ]),
    ]
    const { fetchMock, user } = setUp({ tasks })
    await pick(user, 'Not done in a while')
    // The oldest log of a room that waits comes first.
    expect(order()).toEqual(['Log Dust', 'Log Vacuum', 'Log Clean the toilet'])
    expect(row('Vacuum')).toHaveTextContent(/1 pt, Upstairs bathroom left$/)
    expect(row('Clean the toilet')).toHaveTextContent(/2 pts, Upstairs bathroom left$/)

    await user.click(button('Log Clean the toilet'))
    await findMessage('status', 'Logged Clean the toilet: Upstairs bathroom, +2 pts')
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toEqual([{ roomIds: [7] }])
  })

  it('logs the whole home when all of it waits', async () => {
    const tasks = [withLogs(vacuum, done([1, 2, 3, 4, 5, 6, 7], 9)), withLogs(toilet, [])]
    const { fetchMock, user } = setUp({ tasks })
    await pick(user, 'Not done in a while')
    expect(row('Vacuum')).toHaveTextContent('Last done 9 days ago')
    expect(screen.getByRole('heading', { name: 'Never logged' })).toBeInTheDocument()
    await user.click(button('Log Vacuum'))
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toEqual([{}]),
    )
  })

  it('says the same in edit mode', async () => {
    const { user } = setUp({ tasks: [withLogs(vacuum, done([1, 2], 1)), lamp] })
    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
    await pick(user, 'Not done in a while')
    expect(screen.getByText('5 rooms left')).toBeInTheDocument()
  })
})

describe('the message after a log that somebody else did too', () => {
  const now = new Date().toISOString()
  const roomsOf = (ids) => houseWithFloors.rooms.filter(({ id }) => ids.includes(id))
  const ingrid = { id: 5, username: 'Ingrid' }
  const sam = { id: 6, username: 'Sam' }
  const logOf = (id, person, ids) => ({
    id,
    userId: person.id,
    username: person.username,
    completedAt: now,
    rooms: roomsOf(ids),
  })

  // Logs Vacuum in the whole home, or in one room of a floor. othersToday: what the list had.
  // people: who did it that day. myLastAt: your own log before in the same rooms.
  async function logAfter(othersToday, { room, people = [ingrid], myLastAt = null } = {}) {
    const { routes, user } = setUp({ tasks: [{ ...vacuum, othersToday }, lamp] })
    routes['POST /api/tasks/10/complete'] = ({ body }) => {
      const roomIds = room ? JSON.parse(body).roomIds : [1, 2, 3, 4, 5, 6, 7]
      const { completion } = logAnswer(vacuum, houseWithFloors, JSON.stringify({ roomIds })).body
      const sameDay = { people, completedAt: now, myLastAt }
      return { status: 201, body: { completion: { ...completion, isWholeHome: !room }, sameDay } }
    }
    // The pick of the time before is still on, and a second tap would take it off.
    if (room && !(await screen.findByRole('radio', { name: room })).checked) {
      await pick(user, room)
    }
    await user.click(await screen.findByRole('button', { name: 'Log Vacuum' }))
    const message = await findMessage('status', 'Logged Vacuum')
    return message.textContent.replace(/\s/g, ' ')
  }

  it('names the room that they did, and not the whole home', async () => {
    expect(await logAfter([logOf(60, ingrid, [2])])).toMatch(
      /Ingrid did the downstairs living room at \d{1,2}:\d{2}( [AP]M)?\.$/,
    )
    cleanup()
    expect(await logAfter([logOf(60, ingrid, [5, 6, 7])])).toMatch(/Ingrid did upstairs at \d/)
    cleanup()
    expect(await logAfter([logOf(60, ingrid, [1, 5])])).toMatch(/did 2 of these rooms at \d/)
  })

  it('says "did it too" only for who did all of these rooms', async () => {
    expect(await logAfter([logOf(60, ingrid, [1, 2, 3])], { room: 'Downstairs kitchen' })).toMatch(
      /Ingrid did it too, at \d/,
    )
    cleanup()
    const two = [logOf(60, ingrid, [1]), logOf(61, sam, [2])]
    expect(await logAfter(two, { people: [ingrid, sam] })).toMatch(
      /Ingrid and Sam did some of these rooms today\.$/,
    )
  })

  it('counts two people with the same name as two', async () => {
    const other = { id: 7, username: 'Ingrid' }
    const two = [logOf(60, ingrid, [1]), logOf(61, other, [2])]
    expect(await logAfter(two, { people: [ingrid, other] })).toMatch(
      /Ingrid and Ingrid did some of these rooms today\.$/,
    )
  })

  it('says your own log in the same room, also when the list did not have the other one', async () => {
    const kitchen = { room: 'Downstairs kitchen', myLastAt: now }
    expect(await logAfter([], kitchen)).toMatch(/You already did it at \d{1,2}:\d{2}( [AP]M)?\.$/)
    cleanup()
    expect(await logAfter([logOf(60, ingrid, [1])], kitchen)).toMatch(
      /You already did it at \d[^,]*, and Ingrid at \d/,
    )
  })

  it('says nothing about a log in other rooms, or one that the list did not have', async () => {
    const kitchen = { room: 'Downstairs kitchen' }
    expect(await logAfter([logOf(60, ingrid, [2])], kitchen)).not.toMatch(/Ingrid/)
    cleanup()
    expect(await logAfter([], kitchen)).not.toMatch(/Ingrid/)
  })
})
