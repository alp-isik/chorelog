// The form with the rooms that a home has: picking them, names of your own, floors, and what a save
// sends. Through the whole app with a fake API, on the page that asks for the rooms after a trial was
// kept.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

const kitchen = { id: 11, name: 'Kitchen', kind: 'kitchen', floorId: null, inWholeHome: true }
const bathroom = { id: 12, name: 'Bathroom', kind: 'bathroom', floorId: null, inWholeHome: true }
const music = { id: 13, name: 'Music room', kind: null, floorId: null, inWholeHome: true }
const balcony = { id: 14, name: 'Balcony', kind: 'balcony', floorId: null, inWholeHome: false }
const oneFloor = { floors: [], rooms: [kitchen, bathroom, music] }

const twoFloors = {
  floors: [
    { id: 1, name: 'Downstairs' },
    { id: 2, name: 'Upstairs' },
  ],
  rooms: [
    { ...kitchen, floorId: 1 },
    { ...bathroom, floorId: 1 },
    { ...bathroom, id: 14, floorId: 2 },
  ],
}

// answer: of the load, when it is not the rooms.
async function setUp({ rooms = oneFloor, answer = { body: rooms } } = {}) {
  markLogin()
  const routes = {
    'GET /api/auth/me': { body: { user: { ...alpInFlat, role: 'owner' } } },
    'GET /api/rooms': answer,
    'PUT /api/rooms': { body: rooms },
  }
  const fetchMock = mockApi(routes)
  renderApp({ pathname: '/keep-trial', state: { asksRooms: true } })
  await screen.findByRole('heading', { level: 1, name: 'Which rooms do you have?' })
  return { routes, fetchMock, user: userEvent.setup() }
}

const saves = (fetchMock) => sentBodies(fetchMock, 'PUT', '/api/rooms')
// Without the rooms from before the change, which each save sends too.
const sent = (fetchMock) =>
  saves(fetchMock).map(({ floors, rooms }) => (floors ? { floors } : { rooms }))
const room = (name) => screen.findByRole('checkbox', { name })
const button = (name) => screen.getByRole('button', { name })
const floor = (name) => within(screen.getByRole('region', { name }))

describe('the rooms that a home has', () => {
  it('shows what is saved, and goes on to Chores after a save', async () => {
    const { fetchMock, user } = await setUp()
    expect(await room('Music room')).toBeChecked()
    expect(await room('Bedroom')).not.toBeChecked()

    await user.click(await room('Bedroom'))
    await user.click(button('Save rooms'))

    expect(await screen.findByRole('heading', { level: 1, name: 'Chores' })).toBeInTheDocument()
    expect(await findMessage('status', 'Saved your rooms.')).toBeInTheDocument()
    expect(sent(fetchMock)).toEqual([
      {
        rooms: [
          { id: 11, name: 'Kitchen', kind: 'kitchen' },
          { name: 'Bedroom', kind: 'bedroom' },
          { id: 12, name: 'Bathroom', kind: 'bathroom' },
          { id: 13, name: 'Music room', kind: null },
        ],
      },
    ])
  })

  it('shows no old points on Chores after a save, until the new rooms are there', async () => {
    const { routes, user } = await setUp()
    const vacuum = {
      id: 10,
      name: 'Vacuum',
      basePoints: 4,
      priority: 'low',
      roomScope: 'home',
      roomKind: null,
      roomPoints: 1,
      hasOptions: false,
      requiresNote: false,
      category: null,
      options: [],
    }
    routes['GET /api/chores'] = { body: { chores: [vacuum] } }
    let giveRooms
    const waiting = new Promise((resolve) => (giveRooms = resolve))
    await user.click(await room('Bedroom'))
    routes['GET /api/rooms'] = () => waiting
    await user.click(button('Save rooms'))
    await screen.findByRole('button', { name: 'Log Vacuum' })
    expect(await findMessage('status', 'Loading…')).toBeInTheDocument()

    const bedroom = { id: 15, name: 'Bedroom', kind: 'bedroom', floorId: null, inWholeHome: true }
    giveRooms({ body: { floors: [], rooms: [...oneFloor.rooms, bedroom] } })
    expect(await screen.findByText('4 pts')).toBeInTheDocument()
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument()
  })

  it.each([
    ['says what a chore gives now after the first save', { floors: [], rooms: [] }, true],
    ['says nothing about it when the home had rooms', oneFloor, false],
  ])('%s', async (_, rooms, saysIt) => {
    const chore = { basePoints: 4, priority: 'low', hasOptions: false, options: [] }
    const atHome = { ...chore, roomScope: 'home', roomPoints: 1 }
    const chores = [
      { ...chore, id: 1, name: 'Bins', roomScope: 'none', roomPoints: null },
      // One tap gives as much as before.
      { ...atHome, id: 2, name: 'Air out', basePoints: 3 },
      { ...atHome, id: 3, name: 'Vacuum' },
      { ...atHome, id: 4, name: 'Dust', basePoints: 6 },
    ]
    const { routes, user } = await setUp({ rooms })
    routes['PUT /api/rooms'] = {
      body: { floors: [], rooms: [...oneFloor.rooms, balcony] },
    }
    routes['GET /api/chores'] = { body: { chores } }
    await user.click(await room('Bedroom'))
    await user.click(button('Save rooms'))

    const words = 'Saved your rooms. Vacuum is 3 pts now, 1 for each room.'
    const line = await findMessage('status', 'Saved your rooms.')
    expect(line).toHaveTextContent(saysIt ? words : /^Saved your rooms\.$/)
  })

  it('loads again after a failed load', async () => {
    const { routes, user } = await setUp({
      answer: { status: 503, body: { error: 'The database is not available.' } },
    })
    expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()

    routes['GET /api/rooms'] = { body: oneFloor }
    await user.click(button('Try again'))
    expect(await room('Kitchen')).toBeChecked()
  })

  it('shows the fresh rooms when another admin changed them meanwhile', async () => {
    const text = 'Someone just changed the rooms. Check them and save again.'
    const { routes, fetchMock, user } = await setUp()
    await user.click(await room('Office'))
    routes['PUT /api/rooms'] = { status: 409, body: { error: text } }
    routes['GET /api/rooms'] = { body: { floors: [], rooms: [kitchen, bathroom] } }
    await user.click(button('Save rooms'))

    // So the API knows what this admin saw.
    expect(saves(fetchMock)[0].before).toEqual(oneFloor)
    await waitFor(async () => expect(await room('Office')).not.toBeChecked())
    expect(screen.queryByRole('checkbox', { name: 'Music room' })).not.toBeInTheDocument()
    expect(await findMessage('alert', text)).toBeInTheDocument()
    expect(sent(fetchMock)).toHaveLength(1)

    routes['PUT /api/rooms'] = { body: oneFloor }
    await user.click(await room('Office'))
    await user.click(button('Save rooms'))
    expect(await findMessage('status', 'Saved your rooms.')).toBeInTheDocument()
    expect(screen.queryByText(text)).not.toBeInTheDocument()
  })

  it('says that the logs of a room stay when it is taken out, and keeps its id when it comes back', async () => {
    const { fetchMock, user } = await setUp()
    await user.click(await room('Music room'))
    expect(
      await findMessage('status', 'Music room goes when you save. All its logs stay.'),
    ).toBeInTheDocument()

    await user.click(await room('Music room'))
    expect(screen.queryByText(/goes when you save/)).not.toBeInTheDocument()
    await user.click(button('Save rooms'))
    await waitFor(() =>
      expect(sent(fetchMock)[0].rooms.at(-1)).toEqual({ id: 13, name: 'Music room', kind: null }),
    )
  })
})

describe('adding a room', () => {
  it('adds a name of your own, which can be taken out again', async () => {
    const { user } = await setUp()
    await room('Kitchen')
    await user.click(button('Your own'))
    const field = screen.getByLabelText('Name of the room')
    expect(field).toHaveFocus()

    await user.type(field, ' Winter garden {Enter}')
    expect(await room('Winter garden')).toBeChecked()
    expect(field).toHaveValue('')
    await user.click(await room('Winter garden'))
    expect(await room('Winter garden')).not.toBeChecked()
  })

  it('refuses a name that is there, and picks one that is not picked yet', async () => {
    const { user } = await setUp()
    await room('Kitchen')
    await user.click(button('Your own'))
    const field = screen.getByLabelText('Name of the room')

    await user.type(field, 'kitchen{Enter}')
    expect(field).toHaveAccessibleDescription('kitchen is there already.')
    await user.clear(field)
    await user.type(field, 'office{Enter}')
    expect(await room('Office')).toBeChecked()
  })

  it('knows a bathroom by its name, and saves a name that was not added yet', async () => {
    const { fetchMock, user } = await setUp()
    await room('Kitchen')
    await user.click(button('Your own'))
    await user.type(screen.getByLabelText('Name of the room'), 'Guest bathroom')
    await user.click(button('Save rooms'))

    await waitFor(() =>
      expect(sent(fetchMock)[0].rooms.at(-1)).toEqual({ name: 'Guest bathroom', kind: 'bathroom' }),
    )
  })

  it('adds another bathroom with one tap, only where there is a bathroom', async () => {
    const { fetchMock, user } = await setUp()
    await room('Kitchen')
    expect(screen.queryByRole('button', { name: 'Another bedroom' })).not.toBeInTheDocument()

    await user.click(button('Another bathroom'))
    await user.click(button('Another bathroom'))
    expect(await room('Bathroom 3')).toBeChecked()
    await user.click(button('Save rooms'))
    await waitFor(() =>
      expect(sent(fetchMock)[0].rooms.slice(-2)).toEqual([
        { name: 'Bathroom 2', kind: 'bathroom' },
        { name: 'Bathroom 3', kind: 'bathroom' },
      ]),
    )
  })
})

describe('what a room means for the chores', () => {
  it('says that a balcony and a basement do not count for the whole home', async () => {
    const { user } = await setUp()
    expect(await screen.findByText(/Vacuum then give points for each room/)).toBeInTheDocument()
    expect(screen.queryByText(/for the whole home/)).not.toBeInTheDocument()

    await user.click(await room('Balcony'))
    expect(screen.getByText(/whole home, Balcony does not count\.$/)).toBeInTheDocument()
    await user.click(await room('Basement'))
    expect(screen.getByText(/whole home, Balcony and Basement do not count\.$/)).toBeInTheDocument()
  })

  it('says the same of a garden with a name of your own', async () => {
    const { user } = await setUp()
    await user.click(await screen.findByRole('button', { name: 'Your own' }))
    await user.type(screen.getByLabelText('Name of the room'), 'Back garden{Enter}')
    expect(screen.getByText(/whole home, Back garden does not count\.$/)).toBeInTheDocument()
  })

  it('says over "Save rooms" which room goes', async () => {
    const { user } = await setUp()
    await user.click(await room('Music room'))

    const line = await findMessage('status', 'Music room goes when you save.')
    const isBeforeSave = line.compareDocumentPosition(button('Save rooms'))
    expect(isBeforeSave).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
})

describe('floors', () => {
  it('puts the picked rooms on Downstairs, and asks for the rooms of an empty floor', async () => {
    const { fetchMock, user } = await setUp()
    await user.click(await room('More than one floor'))

    expect(floor('Downstairs').getByRole('checkbox', { name: 'Music room' })).toBeChecked()
    expect(floor('Upstairs').getByText('No rooms yet')).toBeInTheDocument()
    await user.click(button('Save rooms'))
    expect(await findMessage('alert', 'Upstairs has no rooms.')).toBeInTheDocument()

    // The music room is upstairs: it moves with its id, and so with its logs.
    await user.click(floor('Downstairs').getByRole('checkbox', { name: 'Music room' }))
    await user.click(floor('Upstairs').getByRole('button', { name: /^Upstairs/ }))
    await user.click(floor('Upstairs').getByRole('button', { name: 'Your own' }))
    await user.type(screen.getByLabelText('Name of the room'), 'Music room{Enter}')
    await user.click(button('Save rooms'))

    await waitFor(() =>
      expect(sent(fetchMock)).toEqual([
        {
          floors: [
            {
              name: 'Downstairs',
              rooms: [
                { id: 11, name: 'Kitchen', kind: 'kitchen' },
                { id: 12, name: 'Bathroom', kind: 'bathroom' },
              ],
            },
            { name: 'Upstairs', rooms: [{ id: 13, name: 'Music room', kind: null }] },
          ],
        },
      ]),
    )
  })

  it('adds up to 5 floors, each with a name of its own', async () => {
    const { user } = await setUp({ rooms: twoFloors })
    await room('More than one floor')
    for (let count = 0; count < 3; count += 1) {
      await user.click(button('Add a floor'))
    }

    const names = screen.getAllByRole('region').map((card) => card.getAttribute('aria-label'))
    expect(names).toEqual(['Downstairs', 'Upstairs', 'Basement', 'Attic', 'Top floor'])
    expect(floor('Top floor').getByRole('button', { name: /^Top floor/ })).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Add a floor' })).not.toBeInTheDocument()
  })

  it('renames a floor, but not to the name of another one', async () => {
    const { fetchMock, user } = await setUp({ rooms: twoFloors })
    await room('More than one floor')
    await user.click(button('Rename floor Downstairs'))
    const field = screen.getByLabelText('Name of the floor')
    await user.clear(field)
    await user.type(field, 'upstairs{Enter}')
    expect(field).toHaveAccessibleDescription('Another floor is called upstairs.')

    await user.clear(field)
    await user.type(field, 'Ground floor{Enter}')
    expect(button('Rename floor Ground floor')).toHaveFocus()
    await user.click(button('Save rooms'))
    await waitFor(() =>
      expect(sent(fetchMock)[0].floors[0]).toMatchObject({ id: 1, name: 'Ground floor' }),
    )
  })

  it('saves a new floor name that still stands in the field', async () => {
    const { fetchMock, user } = await setUp({ rooms: twoFloors })
    await room('More than one floor')
    await user.click(button('Rename floor Downstairs'))
    const field = screen.getByLabelText('Name of the floor')
    await user.clear(field)
    await user.click(button('Save rooms'))
    await findMessage('alert', 'Type the new name of Downstairs.')

    await user.type(field, 'Ground floor')
    await user.click(button('Save rooms'))

    await waitFor(() =>
      expect(sent(fetchMock)[0].floors.map(({ id, name }) => [id, name])).toEqual([
        [1, 'Ground floor'],
        [2, 'Upstairs'],
      ]),
    )
  })

  it('removes a floor after a question, and with one left the floors are gone', async () => {
    const { fetchMock, user } = await setUp({ rooms: twoFloors })
    await room('More than one floor')
    await user.click(button('Remove floor Downstairs'))
    expect(screen.getByText('Remove Downstairs and its 2 rooms?')).toBeInTheDocument()
    await user.click(button('Remove floor'))

    expect(await room('More than one floor')).not.toBeChecked()
    expect(await room('More than one floor')).toHaveFocus()
    expect(
      await findMessage(
        'status',
        'Kitchen (Downstairs) and Bathroom (Downstairs) go when you save. All their logs stay.',
      ),
    ).toBeInTheDocument()
    await user.click(button('Save rooms'))
    await waitFor(() =>
      expect(sent(fetchMock)).toEqual([
        { rooms: [{ id: 14, name: 'Bathroom', kind: 'bathroom' }] },
      ]),
    )
  })

  it('asks before all rooms come together, and the same name becomes one room', async () => {
    const { fetchMock, user } = await setUp({ rooms: twoFloors })
    await user.click(await room('More than one floor'))
    const question =
      'Put the rooms of all floors together? The same name on two floors becomes one room: Bathroom.'
    expect(screen.getByText(question)).toHaveFocus()

    await user.click(button('Cancel'))
    expect(await room('More than one floor')).toBeChecked()
    expect(await room('More than one floor')).toHaveFocus()

    await user.click(await room('More than one floor'))
    await user.click(button('Put together'))
    expect(screen.queryByText('Downstairs')).not.toBeInTheDocument()
    await user.click(button('Save rooms'))
    await waitFor(() =>
      expect(sent(fetchMock)).toEqual([
        {
          rooms: [
            { id: 11, name: 'Kitchen', kind: 'kitchen' },
            { id: 12, name: 'Bathroom', kind: 'bathroom' },
          ],
        },
      ]),
    )
  })
})
