// The sheets of a room and of a floor: what they show, what they send, and what happens when the API
// says no. With a fake API, on a page that opens them as Chores does.

import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { forgetAnswers } from '../api/lastAnswers'
import { useLoadedHome } from '../rooms/useHome'
import { flatHome, houseWithFloors } from '../test/homes'
import { findMessage, mockApi, sentBodies } from '../test/helpers'
import FloorSheet from './FloorSheet'
import RoomSheet from './RoomSheet'

const OUTDATED = 'Someone just changed the rooms. Check them and save again.'

// thing: "room" or "floor". id: of the one to edit, or null for a new one.
function Page({ thing, id, floorId, onSaved }) {
  const home = useLoadedHome()
  const [isOpen, setIsOpen] = useState(true)
  // The page has the one it was opened with, also when it is gone.
  const [opened, setOpened] = useState(null)
  const found = home[`${thing}s`].find((one) => one.id === id) ?? null
  if (found && !opened) {
    setOpened(found)
  }
  if (!home.isKnown || !isOpen) {
    return null
  }
  const props = { home, onSaved, onClose: () => setIsOpen(false) }
  return thing === 'room' ? (
    <RoomSheet room={opened} floorId={floorId} {...props} />
  ) : (
    <FloorSheet floor={opened} {...props} />
  )
}

async function open(thing, { id = null, floorId = null, home = houseWithFloors } = {}) {
  forgetAnswers()
  const routes = { 'GET /api/rooms': { body: home }, 'PUT /api/rooms': { body: home } }
  const fetchMock = mockApi(routes)
  const onSaved = vi.fn()
  render(<Page thing={thing} id={id} floorId={floorId} onSaved={onSaved} />)
  await screen.findByRole('dialog')
  const saves = () => sentBodies(fetchMock, 'PUT', '/api/rooms')
  return { routes, onSaved, saves, user: userEvent.setup() }
}

const button = (name) => screen.getByRole('button', { name })
const field = (name) => screen.getByRole('textbox', { name })
const names = (rooms) => rooms.map((room) => room.name)

describe('the sheet of a room', () => {
  it('has the name, the picture by the name and the floor of the room', async () => {
    await open('room', { id: 7 })
    expect(screen.getByRole('heading', { name: 'Upstairs bathroom' })).toBeInTheDocument()
    expect(field('Name')).toHaveValue('Bathroom')
    expect(button('Picture: Bathroom')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Floor' })).toHaveDisplayValue('Upstairs')
  })

  it('asks for no floor in a home with one', async () => {
    await open('room', { id: 1, home: flatHome })
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('saves the new name, picture and floor in one go, with the rooms from before', async () => {
    const { user, saves, onSaved } = await open('room', { id: 6 })
    await user.clear(field('Name'))
    await user.type(field('Name'), ' Music room ')
    await user.click(button('Pick a picture'))
    await user.click(screen.getByRole('radio', { name: 'Homework' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Floor' }), 'Downstairs')
    await user.click(button('Save'))

    await waitFor(() => expect(onSaved).toHaveBeenCalledExactlyOnceWith('Saved Music room.'))
    const [{ floors, before }] = saves()
    expect(floors[0].rooms).toContainEqual({
      id: 6,
      name: 'Music room',
      kind: 'office',
      picture: 'homework',
    })
    expect(names(floors[1].rooms)).toEqual(['Bedroom', 'Bathroom'])
    expect(before).toEqual(houseWithFloors)
  })

  it('says at the field why a name does not work', async () => {
    const { user, saves } = await open('room', { id: 6 })
    await user.clear(field('Name'))
    await user.click(button('Save'))
    expect(field('Name')).toHaveAccessibleDescription('Type the name of the room.')
    expect(field('Name')).toHaveFocus()

    await user.type(field('Name'), 'bedroom')
    await user.click(button('Save'))
    expect(field('Name')).toHaveAccessibleDescription('Upstairs has a room bedroom already.')
    // The other floor has none.
    await user.selectOptions(screen.getByRole('combobox', { name: 'Floor' }), 'Downstairs')
    expect(field('Name')).toBeValid()
    expect(saves()).toEqual([])
  })

  it('asks before the room goes, and says that the logs stay', async () => {
    const { user, saves, onSaved } = await open('room', { id: 6 })
    await user.click(button('Take out this room'))
    expect(screen.getByText('Take out Office? All its logs stay.')).toHaveFocus()
    await user.click(button('Cancel'))
    expect(button('Take out this room')).toHaveFocus()
    expect(saves()).toEqual([])

    await user.click(button('Take out this room'))
    await user.click(button('Take out room'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('Took out Office. Its logs stay.'))
    expect(names(saves()[0].floors[1].rooms)).toEqual(['Bedroom', 'Bathroom'])
  })

  it('says when the floor goes with its last room', async () => {
    const home = { ...houseWithFloors, rooms: houseWithFloors.rooms.slice(0, 5) }
    const { user, saves } = await open('room', { id: 5, home })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Floor' }), 'Downstairs')
    expect(screen.getByText('Upstairs has no other room, so it goes.')).toBeInTheDocument()
    await user.click(button('Save'))
    await waitFor(() => expect(saves()).toHaveLength(1))
    expect(saves()[0].rooms).toHaveLength(5)
  })

  it('goes on with the rooms of now when another admin changed them', async () => {
    const { user, routes, saves, onSaved } = await open('room', { id: 6 })
    const [first, ...others] = houseWithFloors.rooms
    const now = { ...houseWithFloors, rooms: [{ ...first, name: 'Big kitchen' }, ...others] }
    routes['PUT /api/rooms'] = { status: 409, body: { error: OUTDATED } }
    routes['GET /api/rooms'] = { body: now }
    await user.type(field('Name'), ' 2')
    await user.click(button('Save'))
    await findMessage('alert', OUTDATED)
    expect(field('Name')).toHaveValue('Office 2')

    routes['PUT /api/rooms'] = { body: now }
    await waitFor(async () => {
      await user.click(button('Save'))
      expect(saves().at(-1).before).toEqual(now)
    })
    expect(names(saves().at(-1).floors[0].rooms)[0]).toBe('Big kitchen')
    expect(names(saves().at(-1).floors[1].rooms)).toContain('Office 2')
    expect(onSaved).toHaveBeenCalledWith('Saved Office 2.')
  })

  it('keeps the room on its floor when another admin took out the picked one', async () => {
    const { user, routes, saves, onSaved } = await open('room', { id: 3 })
    const loft = { ...houseWithFloors.rooms[5], id: 20, name: 'Loft', kind: null, floorId: 9 }
    const now = {
      floors: [houseWithFloors.floors[0], { id: 9, name: 'Attic' }],
      rooms: [...houseWithFloors.rooms.filter(({ floorId }) => floorId === 1), loft],
    }
    const floor = screen.getByRole('combobox', { name: 'Floor' })
    await user.selectOptions(floor, 'Upstairs')
    routes['PUT /api/rooms'] = { status: 409, body: { error: OUTDATED } }
    routes['GET /api/rooms'] = { body: now }
    await user.click(button('Save'))
    await findMessage('alert', OUTDATED)
    await screen.findByRole('option', { name: 'Attic' })
    expect(floor).toHaveDisplayValue('Downstairs')

    routes['PUT /api/rooms'] = { body: now }
    await user.click(button('Save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('Saved Hallway.'))
    expect(
      saves()
        .at(-1)
        .floors.map(({ rooms }) => names(rooms)),
    ).toEqual([['Kitchen', 'Living room', 'Hallway', 'Bathroom'], ['Loft']])
  })

  it('says it when another admin took the room out', async () => {
    const { user, routes } = await open('room', { id: 6 })
    routes['PUT /api/rooms'] = { status: 409, body: { error: OUTDATED } }
    routes['GET /api/rooms'] = {
      body: { ...houseWithFloors, rooms: houseWithFloors.rooms.filter(({ id }) => id !== 6) },
    }
    await user.click(button('Save'))
    expect(await screen.findByText('Somebody took this room out. Its logs stay.')).toHaveFocus()
  })

  it('sends the same again after a lost answer', async () => {
    const { user, routes, saves, onSaved } = await open('room', { id: 6 })
    routes['PUT /api/rooms'] = () => {
      throw new TypeError('Failed to fetch')
    }
    await user.type(field('Name'), ' 2')
    await user.click(button('Save'))
    await waitFor(() => expect(button('Save')).toHaveAttribute('aria-disabled', 'false'))
    expect(field('Name')).toHaveValue('Office 2')
    routes['PUT /api/rooms'] = { body: houseWithFloors }
    await user.click(button('Save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce())
    expect(saves()[1]).toEqual(saves()[0])
  })

  it('asks before it throws away a typed name', async () => {
    const { user } = await open('room', { id: 6 })
    await user.type(field('Name'), ' 2')
    await user.click(button('Close'))
    expect(screen.getByText('Throw away what you typed?')).toBeInTheDocument()
  })
})

describe('the sheet to add a room', () => {
  it('adds a room of the app with one tap, on the picked floor', async () => {
    const { user, saves, onSaved } = await open('room', { floorId: 2 })
    expect(screen.getByRole('combobox', { name: 'Floor' })).toHaveDisplayValue('Upstairs')
    expect(screen.queryByRole('button', { name: 'Office' })).not.toBeInTheDocument()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Floor' }), 'Downstairs')
    await user.click(button('Office'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledExactlyOnceWith('Added Office.'))
    expect(saves()[0].floors[0].rooms).toContainEqual({ name: 'Office', kind: 'office' })
  })

  it('adds a name of your own, and says why one does not work', async () => {
    const { user, saves, onSaved } = await open('room', { home: flatHome })
    const own = field('Or a name of your own')
    await user.click(button('Add room'))
    expect(own).toHaveAccessibleDescription('Type the name of the room.')
    await user.type(own, 'kitchen')
    await user.click(button('Add room'))
    expect(own).toHaveAccessibleDescription('kitchen is there already.')
    await user.clear(own)
    await user.type(own, 'Porch{Enter}')
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('Added Porch.'))
    expect(saves()[0].rooms.at(-1)).toEqual({ name: 'Porch', kind: null })
  })

  it('says under the rooms why a tap did not work', async () => {
    const { user, routes, onSaved } = await open('room', { home: flatHome })
    routes['PUT /api/rooms'] = { status: 500, body: { error: 'Something is down.' } }
    await user.click(button('Bedroom'))
    const alert = await findMessage('alert', 'Something is down.')
    expect(alert.previousElementSibling).toBe(screen.getByRole('list', { name: 'Rooms to add' }))
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('says when the home has the most rooms', async () => {
    const rooms = Array.from({ length: 40 }, (_, index) => ({
      ...flatHome.rooms[0],
      id: index + 1,
      name: `Den ${index}`,
    }))
    await open('room', { home: { floors: [], rooms } })
    expect(screen.getByText('That is the most: 40 rooms.')).toBeInTheDocument()
  })
})

describe('the sheet of a floor', () => {
  it('saves a new name, and says why one does not work', async () => {
    const { user, saves, onSaved } = await open('floor', { id: 2 })
    const name = field('Name of the floor')
    await user.clear(name)
    await user.click(button('Save'))
    expect(name).toHaveAccessibleDescription('Type the name of the floor.')
    await user.type(name, 'downstairs')
    await user.click(button('Save'))
    expect(name).toHaveAccessibleDescription('Another floor is called downstairs.')
    await user.clear(name)
    await user.type(name, 'Attic')
    await user.click(button('Save'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledExactlyOnceWith('Saved Attic.'))
    expect(saves()[0].floors.map(({ id, name: saved }) => [id, saved])).toEqual([
      [1, 'Downstairs'],
      [2, 'Attic'],
    ])
  })

  it('asks before the floor goes with its rooms', async () => {
    const { user, saves, onSaved } = await open('floor', { id: 2 })
    await user.click(button('Take out this floor'))
    expect(
      screen.getByText('Take out Upstairs and its 3 rooms? All their logs stay.'),
    ).toBeInTheDocument()
    await user.click(button('Take out floor'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('Took out Upstairs. Its logs stay.'))
    expect(names(saves()[0].rooms)).toEqual(['Kitchen', 'Living room', 'Hallway', 'Bathroom'])
  })
})

describe('the sheet to add a floor', () => {
  it('makes the rooms of now the first floor, and moves the picked ones', async () => {
    const { user, saves, onSaved } = await open('floor', { home: flatHome })
    expect(field('Name of the new floor')).toHaveValue('Upstairs')
    expect(field('Name of the floor with your other rooms')).toHaveValue('Downstairs')
    const rooms = within(screen.getByRole('group', { name: 'Which rooms are on it?' }))
    await user.click(button('Add floor'))
    expect(rooms.getByRole('checkbox', { name: 'Kitchen' })).toHaveAccessibleDescription(
      'Tap at least one room.',
    )
    await user.click(rooms.getByRole('checkbox', { name: 'Bathroom' }))
    await user.click(rooms.getByRole('checkbox', { name: 'Bedroom' }))
    await user.click(button('Add floor'))
    await waitFor(() => expect(onSaved).toHaveBeenCalledExactlyOnceWith('Added Upstairs.'))
    expect(saves()[0].floors.map((floor) => [floor.name, names(floor.rooms)])).toEqual([
      ['Downstairs', ['Kitchen', 'Balcony']],
      ['Upstairs', ['Bathroom', 'Bedroom']],
    ])
  })

  it('leaves no floor without a room', async () => {
    const { user, saves } = await open('floor', { home: flatHome })
    for (const { name } of flatHome.rooms) {
      await user.click(screen.getByRole('checkbox', { name }))
    }
    await user.click(button('Add floor'))
    await findMessage('alert', 'Leave at least one room on Downstairs.')
    expect(saves()).toEqual([])
  })

  it('says when the home has the most floors', async () => {
    const floors = [1, 2, 3, 4, 5].map((id) => ({ id, name: `Floor ${id}` }))
    await open('floor', { home: { floors, rooms: houseWithFloors.rooms } })
    expect(screen.getByText('That is the most: 5 floors.')).toBeInTheDocument()
  })
})
