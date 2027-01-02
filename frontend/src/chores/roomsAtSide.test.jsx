// The Chores page on a wide window: the rooms at the side, and the search that is always open. The rules
// of the row on a phone: roomsOnChores.test.jsx.

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { alpInFlat, mockApi, onAComputer, onAPhone, renderApp } from '../test/helpers'
import { flatHome, houseWithFloors } from '../test/homes'

function makeChore(id, name, changes) {
  return {
    id,
    name,
    basePoints: 2,
    priority: 'medium',
    hasOptions: false,
    requiresNote: false,
    category: null,
    roomScope: 'none',
    roomKind: null,
    roomId: null,
    options: [],
    lastLoggedAt: null,
    lastLoggedBy: null,
    lastByRoom: [],
    peopleToday: [],
    myLogsToday: [],
    othersToday: [],
    ...changes,
  }
}

const ofKind = (roomKind) => ({ roomScope: 'kind', roomKind })
const chores = [
  makeChore(1, 'Dishes', ofKind('kitchen')),
  makeChore(2, 'Scrub the sink', ofKind('bathroom')),
  makeChore(3, 'Clear the desk', ofKind('office')),
  makeChore(4, 'Water the plants', { category: { id: 9, name: 'Plants', picture: null } }),
]

let routes

beforeEach(() => {
  onAComputer()
  localStorage.setItem('chorelog.login', '1')
  routes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/chores': { body: { chores } },
    'GET /api/rooms': { body: houseWithFloors },
  }
})

const findSide = () => screen.findByRole('group', { name: 'Show chores' })
const word = (side, name) => within(side).getByRole('button', { name })
const room = (side, name) => within(side).getByRole('radio', { name })

describe('the rooms at the side of a wide window', () => {
  it('has all rooms, each floor with its rooms, and the rest, with "Not done in a while" at the end', async () => {
    mockApi(routes)
    renderApp()
    const side = await findSide()

    const rows = [...side.querySelectorAll('.side-place')].map((row) => row.textContent)
    expect(rows).toEqual([
      'All rooms',
      'Downstairs',
      'Kitchen',
      'Living room',
      'Hallway',
      'Bathroom',
      'Upstairs',
      'Bedroom',
      'Office',
      'Bathroom',
      'Other',
      'Plants',
      'Not done in a while',
    ])
    // A screen reader hears which bathroom.
    expect(room(side, 'Upstairs bathroom')).toBeInTheDocument()
    expect(document.querySelector('.place-picker')).toBeNull()
  })

  it('leaves All on for a room picked under it, and a second click shows all again', async () => {
    mockApi(routes)
    renderApp()
    const side = await findSide()

    fireEvent.click(room(side, 'Upstairs office'))
    expect(room(side, 'Upstairs office')).toBeChecked()
    expect(word(side, 'All rooms')).toHaveAttribute('aria-current', 'true')
    expect(screen.queryByText('Dishes')).not.toBeInTheDocument()

    fireEvent.click(room(side, 'Upstairs office'))
    expect(room(side, 'Upstairs office')).not.toBeChecked()
    expect(screen.getAllByText('Dishes').length).toBeGreaterThan(0)
  })

  it('goes back to the floor that a room was picked under', async () => {
    mockApi(routes)
    renderApp()
    const side = await findSide()

    fireEvent.click(word(side, 'Upstairs'))
    fireEvent.click(room(side, 'Upstairs office'))
    expect(word(side, 'Upstairs')).toHaveAttribute('aria-current', 'true')

    fireEvent.keyUp(room(side, 'Upstairs office'), { key: ' ' })
    expect(room(side, 'Upstairs office')).not.toBeChecked()
    expect(word(side, 'Upstairs')).toHaveAttribute('aria-current', 'true')
    expect(screen.getAllByText('Clear the desk').length).toBeGreaterThan(0)
    expect(screen.queryByText('Dishes')).not.toBeInTheDocument()
  })

  it('has one list of picks in a home without floors', async () => {
    routes['GET /api/rooms'] = { body: flatHome }
    mockApi(routes)
    renderApp()
    const side = await findSide()

    expect(room(side, 'All rooms')).toBeChecked()
    expect(within(side).queryByRole('button')).not.toBeInTheDocument()
  })

  it('has the categories in a home without rooms', async () => {
    routes['GET /api/rooms'] = { body: { floors: [], rooms: [] } }
    mockApi(routes)
    renderApp()
    const side = await findSide()

    expect(room(side, 'All chores')).toBeChecked()
    fireEvent.click(room(side, 'Plants'))
    expect(screen.queryByText('Dishes')).not.toBeInTheDocument()
  })
})

describe('the search on a wide window', () => {
  it('is always open, looks in all rooms, and gives the pick back when it is cleared', async () => {
    mockApi(routes)
    renderApp()
    const side = await findSide()
    fireEvent.click(room(side, 'Upstairs office'))

    const field = screen.getByRole('searchbox', { name: 'Search chores' })
    fireEvent.change(field, { target: { value: 'dish' } })
    expect(screen.getAllByText('Dishes').length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    await waitFor(() => expect(field).toHaveValue(''))
    expect(field).toHaveFocus()
    expect(room(side, 'Upstairs office')).toBeChecked()
  })

  // On a phone the focus goes to the row over the list: searchRooms.test.jsx.
  it('opens a found room, and the focus goes to that room at the side', async () => {
    mockApi(routes)
    renderApp()
    const side = await findSide()

    const field = screen.getByRole('searchbox', { name: 'Search chores' })
    fireEvent.change(field, { target: { value: 'office' } })
    fireEvent.click(within(screen.getByRole('list', { name: 'Rooms' })).getByRole('button'))
    expect(room(side, 'Upstairs office')).toBeChecked()
    expect(room(side, 'Upstairs office')).toHaveFocus()
    expect(field).toHaveValue('')
  })

  it('stays open with its word when the window gets narrow, also when the word is deleted', async () => {
    mockApi(routes)
    renderApp()
    await findSide()
    const field = () => screen.getByRole('searchbox', { name: 'Search chores' })
    fireEvent.change(field(), { target: { value: 'dish' } })

    act(onAPhone)
    expect(field()).toHaveValue('dish')
    expect(screen.queryByText('Water the plants')).not.toBeInTheDocument()

    fireEvent.change(field(), { target: { value: '' } })
    expect(field()).toBeInTheDocument()
    expect(screen.getAllByText('Water the plants').length).toBeGreaterThan(0)
  })

  it('keeps the found chores after a log in a narrower window, and "Show all chores" shows the rest', async () => {
    routes['POST /api/chores/4/logs'] = {
      status: 201,
      body: {
        log: {
          id: 50,
          chore: { id: 4, name: 'Water the plants', roomScope: 'none' },
          user: { id: 1, username: 'Alp' },
          option: null,
          quantity: 1,
          pointsEarned: 4,
          doneAt: new Date().toISOString(),
          rooms: [],
        },
        sameDay: null,
      },
    }
    mockApi(routes)
    renderApp()
    await findSide()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search chores' }), {
      target: { value: 'plants' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Log Water the plants' }))
    const showAll = await screen.findByRole('button', { name: 'Show all chores' })

    act(onAPhone)
    fireEvent.click(screen.getByRole('button', { name: 'Show all chores' }))
    expect(showAll).not.toBeInTheDocument()
    expect(screen.getAllByText('Dishes').length).toBeGreaterThan(0)
    expect(screen.getByRole('searchbox', { name: 'Search chores' })).toHaveFocus()
  })
})
