// Picking several chores in edit mode, on the Chores page through the whole app with a fake API: the boxes,
// and archive, move and points for all of them together.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'
import { flatHome, houseWithFloors } from '../test/homes'

const admin = { ...alpInFlat, role: 'admin' }
const laundry = { id: 1, name: 'Laundry' }
const garden = { id: 2, name: 'Garden' }

function makeChore(id, name, fields = {}) {
  return {
    id,
    name,
    basePoints: 2,
    priority: 'low',
    hasOptions: false,
    requiresNote: false,
    membersAddOptions: false,
    category: laundry,
    categoryId: 1,
    roomScope: 'none',
    roomKind: null,
    roomId: null,
    roomPoints: null,
    options: [],
    lastLoggedAt: '2026-12-01T10:00:00.000Z',
    ...fields,
  }
}

const CHORES = [makeChore(10, 'Iron'), makeChore(11, 'Fold'), makeChore(12, 'Hang')]
const gym = makeChore(13, 'Gym', {
  hasOptions: true,
  options: [{ id: 1, label: 'Push', points: 3, followsPoints: false, isActive: true }],
})
const vacuum = makeChore(14, 'Vacuum', { roomScope: 'home', roomPoints: 1 })

async function setUp({ user = admin, chores = CHORES, home, routes: extra = {} } = {}) {
  markLogin()
  const routes = {
    'GET /api/auth/me': { body: { user } },
    'GET /api/chores': { body: { chores } },
    'GET /api/chores/archived': { body: { chores: [makeChore(20, 'Old')] } },
    'GET /api/categories': { body: { categories: [garden, laundry] } },
    ...(home && { 'GET /api/rooms': { body: home } }),
    ...extra,
  }
  const fetchMock = mockApi(routes)
  renderApp('/')
  const visitor = userEvent.setup()
  await visitor.click(await screen.findByRole('button', { name: 'Edit list' }))
  await screen.findAllByRole('checkbox')
  return { routes, fetchMock, user: visitor }
}

const boxes = (name) => screen.getAllByRole('checkbox', { name: `Pick ${name}` })
const bar = () => screen.queryByRole('group', { name: 'Picked chores' })
const barButton = (name) => within(bar()).getByRole('button', { name })
const allGone = (ids) => ({ body: { ids } })

async function pick(user, ...names) {
  for (const name of names) {
    await user.click(boxes(name)[0])
  }
}

it('ticks a chore with a tap on its words, and the bar counts', async () => {
  const { user } = await setUp()
  expect(bar()).not.toBeInTheDocument()

  await user.click(screen.getByText('Iron'))
  await pick(user, 'Fold')
  expect(boxes('Iron')[0]).toBeChecked()
  expect(bar()).toHaveTextContent('2 picked')

  await user.click(screen.getByText('Iron'))
  expect(bar()).toHaveTextContent('1 picked')
})

it('takes the ticks off when edit mode ends', async () => {
  const { user } = await setUp()
  await pick(user, 'Iron')
  await user.click(screen.getByRole('button', { name: 'Stop editing' }))
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Edit list' }))
  expect(boxes('Iron')[0]).not.toBeChecked()
})

it('keeps no tick on a chore that the picked place does not show', async () => {
  const { user } = await setUp({ chores: [...CHORES, makeChore(15, 'Rake', { category: garden })] })
  await pick(user, 'Iron', 'Rake')
  const places = within(screen.getByRole('group', { name: 'Show chores' }))

  await user.click(places.getByRole('radio', { name: 'Garden' }))
  expect(bar()).toHaveTextContent('1 picked')
  await user.click(places.getByRole('radio', { name: 'All' }))
  expect(boxes('Iron')[0]).not.toBeChecked()
  expect(boxes('Rake')[0]).toBeChecked()

  await user.click(places.getByRole('radio', { name: 'Archived' }))
  expect(await screen.findByText('Old')).toBeInTheDocument()
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  expect(bar()).not.toBeInTheDocument()
})

it('ticks a chore of two rooms in both', async () => {
  const wipe = makeChore(16, 'Wipe', { roomScope: 'kind', roomKind: 'bathroom' })
  const { user } = await setUp({ chores: [wipe], home: houseWithFloors })
  expect(boxes('Wipe')).toHaveLength(2)

  await user.click(boxes('Wipe')[1])
  expect(boxes('Wipe')[0]).toBeChecked()
  expect(bar()).toHaveTextContent('1 picked')
})

it('archives them in one request, and each one stays with "Bring back"', async () => {
  const { routes, fetchMock, user } = await setUp()
  routes['PATCH /api/chores/archive'] = () => {
    routes['GET /api/chores'] = { body: { chores: [CHORES[2]] } }
    return allGone([10, 11])
  }
  await pick(user, 'Iron', 'Fold')
  await user.click(barButton('Archive'))

  const text = 'Archived 2 chores. To find them later, tap the pencil, then Archived.'
  expect(await findMessage('status', text)).toBeInTheDocument()
  expect(sentBodies(fetchMock, 'PATCH', '/api/chores/archive')).toEqual([{ ids: [10, 11] }])
  expect(screen.getByRole('button', { name: 'Bring back Iron' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Bring back Fold' })).toBeInTheDocument()
  expect(bar()).not.toBeInTheDocument()
  expect(screen.getByText('Fold').closest('li')).toHaveFocus()
})

it('says how many were gone, and keeps the ticks after an error', async () => {
  const { routes, user } = await setUp({
    routes: { 'PATCH /api/chores/archive': { status: 500, body: { error: 'It broke.' } } },
  })
  await pick(user, 'Iron', 'Fold')
  await user.click(barButton('Archive'))
  expect(await findMessage('alert', 'It broke.')).toBeInTheDocument()
  expect(bar()).toHaveTextContent('2 picked')

  routes['PATCH /api/chores/archive'] = () => {
    routes['GET /api/chores'] = { body: { chores: [CHORES[2]] } }
    return allGone([10])
  }
  await user.click(barButton('Archive'))
  expect(await findMessage('status', 'Archived Iron.')).toHaveTextContent('1 was gone already.')
  await waitFor(() => expect(screen.queryByText('Fold')).not.toBeInTheDocument())
})

it('moves them to a room, and each one keeps its category', async () => {
  const { routes, fetchMock, user } = await setUp({ home: flatHome })
  routes['PATCH /api/chores'] = allGone([10, 11])
  await pick(user, 'Iron', 'Fold')
  await user.click(barButton('Move'))
  const sheet = within(await screen.findByRole('dialog', { name: 'Move 2 chores' }))

  await user.click(sheet.getByRole('button', { name: 'Move' }))
  expect(sheet.getByText('Pick where they are done.')).toBeInTheDocument()
  expect(sentBodies(fetchMock, 'PATCH', '/api/chores')).toEqual([])

  await user.selectOptions(sheet.getByLabelText('Where are they done?'), 'Kitchen')
  await user.click(sheet.getByRole('button', { name: 'Move' }))
  const text = 'Moved 2 chores. They are under Kitchen now.'
  expect(await findMessage('status', text)).toBeInTheDocument()
  const place = { roomScope: 'kind', roomKind: 'kitchen', roomId: null, roomPoints: null }
  expect(sentBodies(fetchMock, 'PATCH', '/api/chores')).toEqual([
    {
      chores: [
        { id: 10, ...place },
        { id: 11, ...place },
      ],
    },
  ])
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(bar()).not.toBeInTheDocument()
})

it('moves them to a category that is not there yet', async () => {
  const { routes, fetchMock, user } = await setUp()
  routes['POST /api/categories'] = { status: 201, body: { category: { id: 9, name: 'Trash' } } }
  routes['PATCH /api/chores'] = allGone([10])
  await pick(user, 'Iron')
  await user.click(barButton('Move'))
  const sheet = within(await screen.findByRole('dialog', { name: 'Move Iron' }))
  await user.selectOptions(sheet.getByLabelText('Where is it done?'), 'Trash')
  await user.click(sheet.getByRole('button', { name: 'Move' }))

  expect(await findMessage('status', 'Moved Iron. It is under Trash now.')).toBeInTheDocument()
  expect(sentBodies(fetchMock, 'PATCH', '/api/chores')).toEqual([
    { chores: [{ id: 10, categoryId: 9 }] },
  ])
})

it('sets the points: for one room in the whole home, and not where the list has them', async () => {
  const { routes, fetchMock, user } = await setUp({
    chores: [...CHORES, gym, vacuum],
    home: flatHome,
  })
  routes['PATCH /api/chores'] = allGone([10, 14])
  await pick(user, 'Iron', 'Gym', 'Vacuum')
  await user.click(barButton('Points'))
  const sheet = within(await screen.findByRole('dialog', { name: 'Points of 3 chores' }))
  expect(sheet.getByText(/^For Vacuum, you get them for every room/)).toHaveTextContent(
    'Gym stays as it is',
  )

  await user.type(sheet.getByLabelText('Points'), '1,5')
  await user.click(sheet.getByRole('button', { name: 'Save' }))
  expect(sheet.getByText('Points must be a whole number from 0 to 100.')).toBeInTheDocument()

  await user.clear(sheet.getByLabelText('Points'))
  await user.type(sheet.getByLabelText('Points'), '4')
  await user.click(sheet.getByRole('button', { name: 'Save' }))
  expect(await findMessage('status', 'Set the points of 2 chores to 4 pts.')).toBeInTheDocument()
  expect(sentBodies(fetchMock, 'PATCH', '/api/chores')).toEqual([
    {
      chores: [
        { id: 10, basePoints: 4 },
        { id: 14, roomPoints: 4 },
      ],
    },
  ])
})

it('has no "Points" in a household that hides them', async () => {
  const household = { ...admin.household, pointsHidden: true }
  const { user } = await setUp({ user: { ...admin, household } })
  await pick(user, 'Iron')
  expect(barButton('Move')).toBeInTheDocument()
  expect(within(bar()).queryByRole('button', { name: 'Points' })).not.toBeInTheDocument()
})

it('says what a move does to the points: of one chore, and of more', async () => {
  const sweep = makeChore(17, 'Sweep', { basePoints: 3, roomScope: 'home', roomPoints: 1 })
  const { user } = await setUp({ chores: [...CHORES, vacuum, sweep], home: flatHome })
  const sheetOf = async (name) => within(await screen.findByRole('dialog', { name }))

  await pick(user, 'Vacuum')
  await user.click(barButton('Move'))
  let sheet = await sheetOf('Move Vacuum')
  await user.selectOptions(sheet.getByLabelText('Where is it done?'), 'Laundry')
  expect(
    sheet.getByText('The points change too: it gives 2 pts then, not 1 pt for each room.'),
  ).toBeInTheDocument()
  await user.click(sheet.getByRole('button', { name: 'Close' }))

  await pick(user, 'Sweep')
  await user.click(barButton('Move'))
  sheet = await sheetOf('Move 2 chores')
  await user.selectOptions(sheet.getByLabelText('Where are they done?'), 'Kitchen')
  expect(
    sheet.getByText(
      'The points change too: a chore that leaves the whole home has other points than the ones for each room. Past logs change too.',
    ),
  ).toBeInTheDocument()

  // A chore that has points for one room from before keeps them.
  await user.click(sheet.getByRole('button', { name: 'Close' }))
  await pick(user, 'Vacuum', 'Sweep', 'Iron')
  await user.click(barButton('Move'))
  sheet = await sheetOf('Move Iron')
  await user.selectOptions(sheet.getByLabelText('Where is it done?'), 'Whole home')
  expect(sheet.getByText(/^The points change too: it gives 1 pt for each room/)).toBeInTheDocument()
})

it('keeps the sheet and the ticks when no answer came, and a second try works', async () => {
  const { routes, fetchMock, user } = await setUp({
    routes: { 'PATCH /api/chores': { status: 502, body: { error: 'No answer.' } } },
  })
  await pick(user, 'Iron', 'Fold')
  await user.click(barButton('Points'))
  const sheet = within(await screen.findByRole('dialog', { name: 'Points of 2 chores' }))
  await user.type(sheet.getByLabelText('Points'), '5')
  await user.click(sheet.getByRole('button', { name: 'Save' }))
  expect(await sheet.findByText('No answer.')).toBeInTheDocument()

  routes['PATCH /api/chores'] = allGone([10, 11])
  await user.click(sheet.getByRole('button', { name: 'Save' }))
  expect(await findMessage('status', 'Set the points of 2 chores to 5 pts.')).toBeInTheDocument()
  const [first, second] = sentBodies(fetchMock, 'PATCH', '/api/chores')
  expect(second).toEqual(first)
})

it('loads the list again when a person goes on after no answer came', async () => {
  const { routes, user } = await setUp()
  routes['PATCH /api/chores/archive'] = () => {
    routes['GET /api/chores'] = { body: { chores: [CHORES[2]] } }
    return { status: 502, body: { error: 'No answer.' } }
  }
  await pick(user, 'Iron', 'Fold')
  await user.click(barButton('Archive'))
  expect(await findMessage('alert', 'No answer.')).toBeInTheDocument()
  expect(bar()).toHaveTextContent('2 picked')

  await pick(user, 'Iron', 'Fold')
  await waitFor(() => expect(screen.queryByText('Iron')).not.toBeInTheDocument())
  expect(screen.getByText('Hang')).toBeInTheDocument()
})

it('leaves the next sheet and the ticks alone when a slow save of a closed one ends', async () => {
  const { routes, user } = await setUp()
  let answer
  routes['PATCH /api/chores'] = () => new Promise((resolve) => (answer = resolve))
  await pick(user, 'Iron', 'Fold')
  await user.click(barButton('Move'))
  const move = within(await screen.findByRole('dialog', { name: 'Move 2 chores' }))
  await user.selectOptions(move.getByLabelText('Where are they done?'), 'Garden')
  await user.click(move.getByRole('button', { name: 'Move' }))
  await user.click(move.getByRole('button', { name: 'Close' }))
  await user.click(barButton('Points'))
  const points = within(await screen.findByRole('dialog', { name: 'Points of 2 chores' }))
  await user.type(points.getByLabelText('Points'), '4')

  answer(allGone([10, 11]))
  const text = 'Moved 2 chores. They are under Garden now.'
  expect(await findMessage('status', text)).toBeInTheDocument()
  expect(points.getByLabelText('Points')).toHaveValue('4')
  expect(points.getByLabelText('Points')).toHaveFocus()
})

it('loads the list again when no answer came for a sheet that was closed', async () => {
  const { routes, user } = await setUp()
  let answer
  routes['PATCH /api/chores'] = () => new Promise((resolve) => (answer = resolve))
  await pick(user, 'Iron')
  await user.click(barButton('Move'))
  const sheet = within(await screen.findByRole('dialog', { name: 'Move Iron' }))
  await user.selectOptions(sheet.getByLabelText('Where is it done?'), 'Garden')
  await user.click(sheet.getByRole('button', { name: 'Move' }))
  await user.click(sheet.getByRole('button', { name: 'Close' }))

  routes['GET /api/chores'] = {
    body: { chores: [makeChore(10, 'Iron at home'), ...CHORES.slice(1)] },
  }
  answer({ status: 502, body: { error: 'No answer.' } })
  expect(await findMessage('alert', 'Could not move Iron. No answer.')).toBeInTheDocument()
  expect(await screen.findByText('Iron at home')).toBeInTheDocument()
})

it('keeps a tick that comes while the others are being archived', async () => {
  const { routes, user } = await setUp()
  let answer
  routes['PATCH /api/chores/archive'] = () => new Promise((resolve) => (answer = resolve))
  await pick(user, 'Iron')
  await user.click(barButton('Archive'))
  await pick(user, 'Hang')

  answer(allGone([10]))
  expect(await screen.findByRole('button', { name: 'Bring back Iron' })).toBeInTheDocument()
  await waitFor(() => expect(bar()).toHaveTextContent('1 picked'))
  expect(boxes('Hang')[0]).toBeChecked()
  expect(boxes('Hang')[0]).toHaveFocus()
})

// Another admin can have changed it since this list loaded, and the message says the new points and place.
it('sends the points and the place also for a chore that has them in the list', async () => {
  const { routes, fetchMock, user } = await setUp({ chores: [...CHORES, vacuum], home: flatHome })
  routes['PATCH /api/chores'] = allGone([10, 14])
  await pick(user, 'Iron')
  await user.click(barButton('Points'))
  let sheet = within(await screen.findByRole('dialog', { name: 'Points of Iron' }))
  await user.type(sheet.getByLabelText('Points'), '2')
  await user.click(sheet.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(bar()).not.toBeInTheDocument())

  await pick(user, 'Iron', 'Vacuum')
  await user.click(barButton('Move'))
  sheet = within(await screen.findByRole('dialog', { name: 'Move 2 chores' }))
  await user.selectOptions(sheet.getByLabelText('Where are they done?'), 'Whole home')
  await user.click(sheet.getByRole('button', { name: 'Move' }))
  await waitFor(() => expect(bar()).not.toBeInTheDocument())

  const wholeHome = { roomScope: 'home', roomKind: null, roomId: null }
  expect(sentBodies(fetchMock, 'PATCH', '/api/chores')).toEqual([
    { chores: [{ id: 10, basePoints: 2 }] },
    {
      chores: [
        { id: 10, ...wholeHome, roomPoints: 1 },
        { id: 14, ...wholeHome, roomPoints: 1 },
      ],
    },
  ])
})

it('says nothing about points for a move in a home without rooms, where they stay', async () => {
  const { user } = await setUp({ chores: [vacuum] })
  await pick(user, 'Vacuum')
  await user.click(barButton('Move'))
  const sheet = within(await screen.findByRole('dialog', { name: 'Move Vacuum' }))
  await user.selectOptions(sheet.getByLabelText('Where is it done?'), 'Garden')
  expect(sheet.queryByText(/^The points change too/)).not.toBeInTheDocument()
})

async function noteOfMove(user, name, place) {
  await pick(user, name)
  await user.click(barButton('Move'))
  const sheet = within(await screen.findByRole('dialog', { name: `Move ${name}` }))
  await user.selectOptions(sheet.getByLabelText('Where is it done?'), place)
  return sheet.queryByText(/^(The points change|Past logs change)/)?.textContent
}

// High priority counts 3 times, as in the row of the chore.
it('says the points of a move with the priority in them', async () => {
  const mop = makeChore(18, 'Mop', { priority: 'high', roomScope: 'home', roomPoints: 1 })
  const { user } = await setUp({ chores: [mop], home: flatHome })
  expect(await noteOfMove(user, 'Mop', 'Laundry')).toBe(
    'The points change too: it gives 6 pts then, not 3 pts for each room.',
  )
})

it('says that past logs change for a chore that was in the whole home before', async () => {
  const mop = makeChore(18, 'Mop', { basePoints: 3, roomPoints: 1 })
  const { user } = await setUp({ chores: [mop], home: flatHome })
  expect(await noteOfMove(user, 'Mop', 'Kitchen')).toBe(
    'Past logs change: each room in them gives the points of the chore then.',
  )
})

it('says that past logs change when a chore of one room goes to the whole home', async () => {
  const mop = makeChore(18, 'Mop', { basePoints: 5, roomScope: 'kind', roomKind: 'kitchen' })
  const { user } = await setUp({ chores: [mop], home: flatHome })
  expect(await noteOfMove(user, 'Mop', 'Whole home')).toBe(
    'The points change too: it gives 1 pt for each room. You can change that with Points. Past logs change too.',
  )
})

it('loads the list again when edit mode ended before an archive got no answer', async () => {
  const { routes, user } = await setUp()
  let answer
  routes['PATCH /api/chores/archive'] = () => new Promise((resolve) => (answer = resolve))
  await pick(user, 'Iron')
  await user.click(barButton('Archive'))
  await user.click(screen.getByRole('button', { name: 'Stop editing' }))

  routes['GET /api/chores'] = { body: { chores: CHORES.slice(1) } }
  answer({ status: 502, body: { error: 'No answer.' } })
  await waitFor(() => expect(screen.queryByText('Iron')).not.toBeInTheDocument())
  expect(screen.getByText('Hang')).toBeInTheDocument()
})

// Without them it looks like a home with no rooms, and the save would change the wrong fields.
it('moves nothing and sets no points while the rooms are not here', async () => {
  const { routes, user } = await setUp({
    chores: [vacuum],
    routes: { 'GET /api/rooms': { status: 500, body: { error: 'It broke.' } } },
  })
  await pick(user, 'Vacuum')
  await user.click(barButton('Points'))
  let sheet = within(await screen.findByRole('dialog', { name: 'Points of Vacuum' }))
  expect(sheet.getByText(/^Your rooms did not load\./)).toBeInTheDocument()
  expect(sheet.queryByLabelText('Points')).not.toBeInTheDocument()

  routes['GET /api/rooms'] = { body: flatHome }
  await user.click(sheet.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByLabelText('Points')).toBeInTheDocument()
  sheet = within(screen.getByRole('dialog', { name: 'Points of Vacuum' }))
  expect(sheet.getByText(/for every room you do/)).toBeInTheDocument()
})
