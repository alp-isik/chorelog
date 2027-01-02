// The search on Chores for a room, and a new chore that starts from a room or has the name of one that
// is there. Through the whole app with a fake API.

import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'
import { houseWithFloors } from '../test/homes'

const makeChore = (id, name, fields) => ({
  id,
  name,
  basePoints: 1,
  priority: 'low',
  hasOptions: false,
  membersAddOptions: false,
  requiresNote: false,
  category: null,
  options: [],
  roomScope: 'none',
  roomKind: null,
  roomId: null,
  roomPoints: null,
  lastByRoom: [],
  ...fields,
})
const vacuum = makeChore(10, 'Vacuum', { roomScope: 'home', roomPoints: 1 })
const toilet = makeChore(11, 'Clean the toilet', { roomScope: 'kind', roomKind: 'bathroom' })
const plants = makeChore(12, 'Water the plants')
const paper = makeChore(13, 'Refill toilet paper', { roomScope: 'room', roomId: 7 })

function setUp({ chores = [vacuum, toilet, plants], role = 'owner', home = houseWithFloors } = {}) {
  markLogin()
  const fetchMock = mockApi({
    'GET /api/auth/me': { body: { user: { ...alpInFlat, role } } },
    'GET /api/chores': { body: { chores } },
    'GET /api/rooms': { body: home },
    'GET /api/categories': { body: { categories: [] } },
    'POST /api/chores': { status: 201, body: { chore: paper } },
    'PATCH /api/chores/13': { body: { chore: paper } },
  })
  renderApp('/')
  return { fetchMock, user: userEvent.setup() }
}

const button = (name) => screen.getByRole('button', { name })
const pick = async (user, name) => user.click(await screen.findByRole('radio', { name }))
const places = () => {
  const list = screen.queryByRole('list', { name: 'Rooms' })
  return list ? within(list).getAllByRole('button') : []
}
async function search(user, text) {
  await user.click(await screen.findByRole('button', { name: 'Search chores' }))
  await user.keyboard(text)
}
const where = () => screen.getByLabelText('Where is it done?')
const choices = () =>
  within(where())
    .getAllByRole('option')
    .map((option) => option.textContent)

describe('a search for a room', () => {
  it('opens the room with a tap, closes the search, and the focus goes to its button', async () => {
    const { user } = setUp()
    await search(user, 'bedroom')
    expect(places().map((place) => place.textContent)).toEqual(['Upstairs bedroom'])

    await user.click(places()[0])
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Upstairs bedroom' })).toBeInTheDocument()
    expect(button('Log Vacuum')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Upstairs bedroom' })).toHaveFocus()
  })

  it('leaves "All" on, with every room in the row, also when a floor was on before', async () => {
    const { user } = setUp()
    await user.click(await screen.findByRole('button', { name: 'Downstairs' }))
    await search(user, 'bedroom')
    await user.click(places()[0])
    expect(button('All')).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('radio', { name: 'Upstairs bedroom' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Downstairs kitchen' })).toBeInTheDocument()
  })

  it('finds the rooms of a floor by its name, and opens one with the keyboard', async () => {
    const { user } = setUp()
    await search(user, 'upstairs')
    expect(places().map((place) => place.textContent)).toEqual([
      'Upstairs bedroom',
      'Upstairs office',
      'Upstairs bathroom',
    ])
    act(() => places()[2].focus())
    await user.keyboard('{Enter}')
    expect(screen.getByRole('radio', { name: 'Upstairs bathroom' })).toHaveFocus()
  })

  it('shows the rooms first, and then the chores that match', async () => {
    const { user } = setUp()
    await search(user, 'bathroom')
    expect(places()).toHaveLength(2)
    const log = button('Log Clean the toilet')
    expect(places()[1].compareDocumentPosition(log)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('offers no chore with the name of a room, but still one with a part of it', async () => {
    const { user } = setUp()
    await search(user, 'bedroom')
    expect(screen.queryByRole('button', { name: /^Add "/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/No chores match/)).not.toBeInTheDocument()

    await user.clear(screen.getByRole('searchbox'))
    await user.keyboard('bed')
    expect(places()).toHaveLength(1)
    expect(button('Add "bed"')).toBeInTheDocument()
  })

  it('offers no chore with the name of a room in edit mode', async () => {
    const { user } = setUp()
    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
    await search(user, 'bedroom')
    expect(await screen.findByText('No chores match.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Add "/ })).not.toBeInTheDocument()
  })

  it('tells a member nothing about adding when a room matches', async () => {
    const { user } = setUp({ role: 'member' })
    await search(user, 'bed')
    expect(places()).toHaveLength(1)
    expect(screen.queryByText(/to add it/)).not.toBeInTheDocument()
  })
})

describe('a new chore from one bathroom of two', () => {
  it('starts with any bathroom, and can be only for this one', async () => {
    const { fetchMock, user } = setUp()
    await pick(user, 'Upstairs bathroom')
    await user.click(button('Add a chore'))
    expect(where()).toHaveDisplayValue('Any bathroom')
    const any = choices().indexOf('Any bathroom')
    expect(choices()[any + 1]).toBe('Only the upstairs bathroom')
    expect(choices().filter((choice) => choice.startsWith('Only'))).toHaveLength(1)

    await user.type(screen.getByLabelText('Name'), 'Refill toilet paper')
    await user.selectOptions(where(), 'Only the upstairs bathroom')
    await user.type(screen.getByLabelText('Points'), '1')
    expect(screen.getByText('Each log gives 1 × 1 = 1 pt.')).toBeInTheDocument()
    await user.click(button('Add chore'))
    await waitFor(() => expect(sentBodies(fetchMock, 'POST', '/api/chores')).toHaveLength(1))
    const [body] = sentBodies(fetchMock, 'POST', '/api/chores')
    expect(body).toMatchObject({ roomScope: 'room', roomId: 7 })
    expect(body).not.toHaveProperty('offeredRoomId')
  })

  it('starts with the whole home when that shows, also in a home of one room', async () => {
    const studio = { floors: [], rooms: [{ ...houseWithFloors.rooms[0], floorId: null }] }
    const { user } = setUp({ home: studio })
    await pick(user, 'Whole home')
    await user.click(button('Add a chore'))
    expect(where()).toHaveValue('home')
  })

  it('starts with the only room of a picked floor, and with no place on a floor of more', async () => {
    const rooms = houseWithFloors.rooms.filter(
      ({ name, floorId }) => floorId === 1 || name === 'Office',
    )
    const { user } = setUp({ home: { ...houseWithFloors, rooms } })
    await user.click(await screen.findByRole('button', { name: 'Upstairs' }))
    await user.click(button('Add a chore'))
    expect(where()).toHaveValue('kind office')
    await user.click(button('Close'))
    await user.click(button('Downstairs'))
    await user.click(button('Add a chore'))
    expect(where()).toHaveValue('other')
  })

  it('has no such choice from a room that is the only one of its kind', async () => {
    const { user } = setUp()
    await pick(user, 'Upstairs bedroom')
    await user.click(button('Add a chore'))
    expect(where()).toHaveDisplayValue('Bedroom')
    expect(choices().filter((choice) => choice.startsWith('Only'))).toEqual([])
  })
})

describe('a chore of one bathroom of two', () => {
  it('stands only in that room, and under its name in a search', async () => {
    const { user } = setUp({ chores: [vacuum, toilet, paper] })
    expect(await screen.findAllByRole('button', { name: 'Log Refill toilet paper' })).toHaveLength(
      1,
    )
    await user.click(button('Search chores'))
    await user.keyboard('paper')
    expect(await screen.findByRole('heading', { name: 'Upstairs bathroom' })).toBeInTheDocument()
    await user.clear(screen.getByRole('searchbox'))

    await pick(user, 'Downstairs bathroom')
    expect(button('Log Clean the toilet')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log Refill toilet paper' })).toBeNull()
    await user.click(button('Upstairs'))
    await pick(user, 'Upstairs bathroom')
    expect(button('Log Refill toilet paper')).toBeInTheDocument()
  })

  it('shows its room when it is edited, and keeps it on offer after another pick', async () => {
    const { fetchMock, user } = setUp({ chores: [vacuum, toilet, paper] })
    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
    await user.click(await screen.findByRole('button', { name: 'Edit Refill toilet paper' }))
    await screen.findByLabelText('Name')
    expect(where()).toHaveDisplayValue('Only the upstairs bathroom')

    await user.selectOptions(where(), 'Any bathroom')
    await user.selectOptions(where(), 'Only the upstairs bathroom')
    await user.selectOptions(where(), 'Any bathroom')
    await user.click(button('Save'))
    await findMessage('status', 'Saved Refill toilet paper. It is under Bathroom now.')
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/13')).toEqual([
      { roomScope: 'kind', roomKind: 'bathroom', roomId: null, roomPoints: null },
    ])
  })
})

describe('a new chore with the name of one that is there', () => {
  it('says so and where that one stands, and can still be added', async () => {
    const { fetchMock, user } = setUp()
    await user.click(await screen.findByRole('button', { name: 'Add a chore' }))
    const name = screen.getByLabelText('Name')
    await user.type(name, ' water the PLANTS ')
    await findMessage('status', 'You have this under Other.')
    expect(name).toHaveAccessibleDescription('You have this under Other.')
    expect(name).not.toHaveAttribute('aria-invalid')

    await user.type(screen.getByLabelText('Points'), '1')
    await user.click(button('Add chore'))
    await waitFor(() => expect(sentBodies(fetchMock, 'POST', '/api/chores')).toHaveLength(1))
  })

  it('says in how many places when there are more, and nothing after another name', async () => {
    const second = makeChore(14, 'Water the plants', { roomScope: 'kind', roomKind: 'office' })
    const { user } = setUp({ chores: [vacuum, plants, second] })
    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
    await user.click(await screen.findByRole('button', { name: 'Add a chore to Upstairs office' }))
    await user.type(screen.getByLabelText('Name'), 'Water the plants')
    await findMessage('status', 'You have this in 2 places.')
    await user.type(screen.getByLabelText('Name'), ' outside')
    expect(screen.queryByText(/You have this/)).not.toBeInTheDocument()
  })

  it('names no place in a list that has no headings', async () => {
    const { user } = setUp({ chores: [plants], home: { floors: [], rooms: [] } })
    await user.click(await screen.findByRole('button', { name: 'Add a chore' }))
    await user.type(screen.getByLabelText('Name'), 'Water the plants')
    await findMessage('status', 'You have this already.')
  })
})
