// The page for the first rooms of a home, through the whole app with a fake API. In a home with rooms
// its address opens edit mode on Chores.

import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'
import { houseWithFloors } from '../test/homes'

const noRooms = { floors: [], rooms: [] }
const kitchen = { id: 11, name: 'Kitchen', kind: 'kitchen', floorId: null, inWholeHome: true }

function setUp({ role = 'admin', answer = { body: noRooms } } = {}) {
  markLogin()
  const routes = {
    'GET /api/auth/me': { body: { user: { ...alpInFlat, role } } },
    'GET /api/rooms': answer,
    'PUT /api/rooms': { body: { floors: [], rooms: [kitchen] } },
  }
  const fetchMock = mockApi(routes)
  renderApp('/people/settings/rooms')
  return { routes, fetchMock, user: userEvent.setup() }
}

const saves = (fetchMock) => sentBodies(fetchMock, 'PUT', '/api/rooms')
const room = (name) => screen.findByRole('checkbox', { name })
const button = (name) => screen.getByRole('button', { name })
const findButton = (name) => screen.findByRole('button', { name })
const findTitle = (name) => screen.findByRole('heading', { level: 1, name })

describe('the page for the first rooms', () => {
  it('saves them, says so, and goes to edit mode on Chores', async () => {
    const { routes, fetchMock, user } = setUp()
    expect(await findTitle('Rooms')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Chores' })).toBeInTheDocument()

    await user.click(await room('Kitchen'))
    routes['GET /api/rooms'] = { body: { floors: [], rooms: [kitchen] } }
    await user.click(button('Save rooms'))

    expect(await findButton('Stop editing')).toBeInTheDocument()
    expect(await findMessage('status', 'Saved your rooms.')).toBeInTheDocument()
    expect(saves(fetchMock)).toEqual([
      { rooms: [{ name: 'Kitchen', kind: 'kitchen' }], before: noRooms },
    ])
  })

  it('saves a change when the person goes to another page', async () => {
    const { fetchMock, user } = setUp()
    await user.click(await room('Office'))
    await user.click(screen.getByRole('link', { name: 'Points' }))

    expect(await findMessage('status', 'Saved your rooms.')).toBeInTheDocument()
    expect(saves(fetchMock)).toHaveLength(1)
    expect(await findTitle('Points')).toBeInTheDocument()
  })

  it('says what is missing when a change can not be saved on the way to another page', async () => {
    const { fetchMock, user } = setUp()
    await user.click(await room('Kitchen'))
    await user.click(await room('More than one floor'))
    await user.click(screen.getByRole('link', { name: 'Points' }))

    await findMessage('alert', 'Your rooms are not saved. Upstairs has no rooms.')
    expect(saves(fetchMock)).toEqual([])
  })

  it('takes that away when the rooms are saved after all', async () => {
    const { user } = setUp()
    await user.click(await room('Kitchen'))
    await user.click(await room('More than one floor'))
    await user.click(screen.getByRole('link', { name: 'Points' }))
    await findMessage('alert', 'Your rooms are not saved.')

    await user.click(screen.getByRole('link', { name: 'Chores' }))
    await user.click(await findButton('Edit list'))
    await user.click(await screen.findByRole('button', { name: 'Add your rooms' }))
    await user.click(await room('Kitchen'))
    await user.click(button('Save rooms'))

    expect(await findMessage('status', 'Saved your rooms.')).toBeInTheDocument()
    expect(screen.queryByText(/not saved/)).not.toBeInTheDocument()
  })

  it('says so too when a floor would get the name of another one', async () => {
    const { fetchMock, user } = setUp()
    await user.click(await room('Kitchen'))
    await user.click(await room('More than one floor'))
    await user.click(button('Rename floor Downstairs'))
    await user.clear(screen.getByLabelText('Name of the floor'))
    await user.type(screen.getByLabelText('Name of the floor'), 'Upstairs')
    await user.click(screen.getByRole('link', { name: 'Back to Chores' }))

    await findMessage('alert', 'Your rooms are not saved. Another floor is called Upstairs.')
    expect(saves(fetchMock)).toEqual([])
  })

  it('sends nothing when nothing changed', async () => {
    const { fetchMock, user } = setUp()
    await room('Kitchen')
    await user.click(screen.getByRole('link', { name: 'Points' }))

    await findTitle('Points')
    expect(saves(fetchMock)).toEqual([])
  })
})

describe('its address in a home with rooms', () => {
  it('opens edit mode on Chores, but only once the rooms are known', async () => {
    let giveRooms
    setUp({ answer: () => new Promise((resolve) => (giveRooms = resolve)) })
    await findTitle('Rooms')
    expect(await screen.findByText('Loading rooms…')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save rooms' })).not.toBeInTheDocument()

    giveRooms({ body: houseWithFloors })
    expect(await findTitle('Chores')).toBeInTheDocument()
    expect(await findButton('Stop editing')).toBeInTheDocument()
  })

  it('stays when the rooms do not load, and opens Chores after "Try again"', async () => {
    const text = 'The database is not available.'
    const { routes, user } = setUp({ answer: { status: 503, body: { error: text } } })
    expect(await findMessage('alert', text)).toBeInTheDocument()

    routes['GET /api/rooms'] = { body: houseWithFloors }
    await user.click(button('Try again'))
    expect(await findButton('Stop editing')).toBeInTheDocument()
  })

  it.each([
    ['with rooms', houseWithFloors],
    ['without rooms', noRooms],
  ])('opens Chores for a member of a home %s, with no edit mode', async (_, body) => {
    const { fetchMock } = setUp({ role: 'member', answer: { body } })

    expect(await findTitle('Chores')).toBeInTheDocument()
    await waitFor(() => expect(sentBodies(fetchMock, 'GET', '/api/rooms')).toHaveLength(1))
    expect(screen.queryByRole('button', { name: 'Stop editing' })).not.toBeInTheDocument()
  })
})
