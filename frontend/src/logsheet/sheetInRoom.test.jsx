// The log sheet that opens from a room or a floor of the list: "Where" starts there, and it says only
// what was done there today.

import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/useAuth'
import { HomeContext } from '../rooms/useHome'
import { alpInFlat, mockApi, sentBodies } from '../test/helpers'
import { houseWithFloors } from '../test/homes'
import LogSheet from './LogSheet'

const vacuum = {
  id: 10,
  name: 'Vacuum',
  basePoints: 4,
  priority: 'low',
  hasOptions: false,
  membersAddOptions: false,
  requiresNote: false,
  options: [],
  roomScope: 'home',
  roomKind: null,
  roomId: null,
  roomPoints: 1,
}
const toilet = {
  ...vacuum,
  id: 11,
  name: 'Clean the toilet',
  roomScope: 'kind',
  roomKind: 'bathroom',
  roomPoints: null,
}

const roomsOf = (...ids) => houseWithFloors.rooms.filter(({ id }) => ids.includes(id))

function logIn(ids, fields) {
  return {
    id: 50,
    option: null,
    quantity: 1,
    doneAt: new Date().toISOString(),
    isWholeHome: false,
    rooms: roomsOf(...ids).map(({ id, name, floorId }) => ({
      id,
      name,
      floorName: houseWithFloors.floors.find((floor) => floor.id === floorId).name,
    })),
    ...fields,
  }
}

// routes: the answers of the API that the test needs.
function openSheet({ chore = vacuum, home = houseWithFloors, routes = {}, ...props }) {
  const fetchMock = mockApi(routes)
  const onLog = vi.fn()
  render(
    <AuthContext value={{ user: alpInFlat }}>
      <HomeContext value={{ ...home, isKnown: true, isLoading: false, error: null }}>
        <LogSheet
          chore={chore}
          timeZone="Europe/Oslo"
          onLog={onLog}
          myLogs={[]}
          onUndo={() => {}}
          onListChanged={() => {}}
          onClose={() => {}}
          {...props}
        />
      </HomeContext>
    </AuthContext>,
  )
  return { onLog, fetchMock, user: userEvent.setup() }
}

const button = (name) => screen.getByRole('button', { name })

describe('a chore of the whole home', () => {
  it('starts on the open room', async () => {
    const { onLog, user } = openSheet({ hereRooms: roomsOf(2) })

    expect(screen.getByRole('radio', { name: 'Pick rooms' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Living room' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Kitchen' })).not.toBeChecked()
    await user.click(button(/^Log it, \+1.pt$/))
    expect(onLog).toHaveBeenCalledWith({ quantity: 1, roomIds: [2] })
  })

  it('starts on the open floor', () => {
    openSheet({ hereRooms: roomsOf(5, 6, 7) })
    expect(screen.getByRole('radio', { name: 'Upstairs' })).toBeChecked()
  })

  it('starts on the rooms of a log that waits, not on the open room', () => {
    openSheet({ hereRooms: roomsOf(2), start: logIn([5, 6, 7]) })
    expect(screen.getByRole('radio', { name: 'Upstairs' })).toBeChecked()
  })
})

describe('rooms that are not part of the whole home', () => {
  const room = (id, name, kind) => ({ id, name, kind, floorId: null, inWholeHome: false })
  const balcony = room(1, 'Balcony', 'balcony')
  const basement = room(2, 'Basement', 'basement')

  it('log the only room, with the points that its row says', async () => {
    const { onLog, user } = openSheet({
      home: { floors: [], rooms: [balcony] },
      hereRooms: [balcony],
    })
    expect(screen.getByText('Balcony')).toBeInTheDocument()
    await user.click(button(/^Log it, \+1.pt$/))
    expect(onLog).toHaveBeenCalledWith({ quantity: 1, roomIds: [1] })
  })

  it('can be picked, and there is no "Whole home"', async () => {
    const { onLog, user } = openSheet({
      home: { floors: [], rooms: [balcony, basement] },
      hereRooms: [balcony],
    })
    expect(screen.queryByRole('radio', { name: 'Whole home' })).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Balcony' })).toBeChecked()
    await user.click(button(/^Log it, \+1.pt$/))
    expect(onLog).toHaveBeenCalledWith({ quantity: 1, roomIds: [1] })
  })
})

describe('the logs of today', () => {
  it('show, with Undo, when they are of this room', () => {
    openSheet({
      hereRooms: roomsOf(2),
      myLogs: [logIn([1, 2, 3, 4, 5, 6, 7], { isWholeHome: true })],
      othersLogs: [logIn([2], { id: 51, username: 'Mia' })],
    })
    expect(screen.getByText(/^You logged it at .*: Whole home$/)).toBeInTheDocument()
    expect(button('Undo Vacuum')).toBeInTheDocument()
    expect(screen.getByText(/^Mia logged it at .*: Downstairs living room$/)).toBeInTheDocument()
  })

  it('do not show when they are of another room', () => {
    openSheet({
      hereRooms: roomsOf(2),
      myLogs: [logIn([5])],
      othersLogs: [logIn([1], { id: 51, username: 'Mia' })],
    })
    expect(screen.queryByText(/logged it at/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Undo Vacuum' })).not.toBeInTheDocument()
  })
})

describe('a chore of one kind of room', () => {
  it('asks nothing in one of the two bathrooms, and says which one it is', async () => {
    const { onLog, user } = openSheet({ chore: toilet, hereRooms: roomsOf(7) })

    expect(screen.queryByText('Which bathroom?')).not.toBeInTheDocument()
    expect(screen.getByText('Upstairs bathroom')).toBeInTheDocument()
    await user.click(button(/^Log it, \+4.pts$/))
    expect(onLog).toHaveBeenCalledWith({ quantity: 1, roomIds: [7] })
  })

  it('asks only about the bathrooms of the open floor', () => {
    const guest = { ...roomsOf(7)[0], id: 8, name: 'Guest bathroom' }
    const home = { ...houseWithFloors, rooms: [...houseWithFloors.rooms, guest] }
    openSheet({ chore: toilet, home, hereRooms: [...roomsOf(5, 6, 7), guest] })

    expect(screen.getByText('Which bathroom?')).toBeInTheDocument()
    expect(button('Bathroom, 4 pts')).toBeInTheDocument()
    expect(button('Guest bathroom, 4 pts')).toBeInTheDocument()
    expect(button('Both, 8 pts')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Log/ })).not.toBeInTheDocument()
  })
})

describe('a chore with an open list in one of two bathrooms, with no name on it', () => {
  // Its names were all removed, and its logs still have them: so it keeps its list.
  const openList = { ...toilet, hasOptions: true, membersAddOptions: true }
  const routes = {
    'POST /api/chores/11/options': { status: 201, body: { option: { id: 70, label: 'Bleach' } } },
  }
  const addsOf = (fetchMock) => sentBodies(fetchMock, 'POST', '/api/chores/11/options')

  async function typeBleach(user) {
    await user.click(button('Your own'))
    await user.type(screen.getByRole('searchbox', { name: 'What was it?' }), 'Bleach')
  }

  it('asks for the bathroom before it adds a typed name, and then logs both', async () => {
    const { onLog, fetchMock, user } = openSheet({ chore: openList, routes })

    await typeBleach(user)
    await user.click(button('Add “Bleach” and log it'))
    expect(screen.getByText('Pick the bathroom.')).toBeInTheDocument()
    expect(button('Downstairs, 4 pts')).toHaveFocus()
    expect(addsOf(fetchMock)).toEqual([])
    expect(onLog).not.toHaveBeenCalled()

    await user.click(button('Upstairs, 4 pts'))
    await waitFor(() =>
      expect(onLog).toHaveBeenCalledWith({ quantity: 1, roomIds: [7], selectedOptionId: 70 }),
    )
    expect(addsOf(fetchMock)).toEqual([{ label: 'Bleach' }])
  })

  it('logs a tapped bathroom with no name while nothing is typed', async () => {
    const { onLog, user } = openSheet({ chore: openList, routes })
    await user.click(button('Your own'))
    await user.click(button('Upstairs, 4 pts'))
    expect(onLog).toHaveBeenCalledWith({ quantity: 1, roomIds: [7] })
  })
})

describe('a dinner in one of two kitchens', () => {
  const kind = { points: 4, parentId: null, isActive: true, timesLately: 0, lastLoggedAt: null }
  const pasta = { ...kind, id: 70, label: 'Pasta', kindKey: 'pasta' }
  const dinner = {
    ...vacuum,
    id: 18,
    name: 'Make dinner',
    hasOptions: true,
    membersAddOptions: true,
    options: [pasta, { ...kind, id: 71, label: 'Carbonara', parentId: 70, kindKey: null }],
    roomScope: 'kind',
    roomKind: 'kitchen',
    roomPoints: null,
  }
  const kitchens = [
    { id: 1, name: 'Kitchen', kind: 'kitchen', floorId: null, inWholeHome: true },
    { id: 2, name: 'Cabin kitchen', kind: 'kitchen', floorId: null, inWholeHome: true },
  ]
  const answer = { log: { ...logIn([]), option: pasta } }
  const radio = (name) => screen.getByRole('radio', { name })

  // Opens the sheet and taps Pasta, for the first kitchen. onLog: answers the tap.
  async function logPasta(onLog) {
    const { user } = openSheet({
      chore: dinner,
      home: { floors: [], rooms: kitchens },
      onLog,
      onChangeLog: vi.fn(),
    })
    await user.click(radio('Kitchen'))
    await user.click(button('Pasta, open'))
    return user
  }

  it('can not get another kitchen from the tap on: the API has no such change of a log', async () => {
    let arrive
    await logPasta(() => new Promise((resolve) => (arrive = resolve)))

    expect(screen.getByText('Logging Pasta…')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Where' })).not.toBeInTheDocument()
    await act(async () => arrive(answer))
    expect(screen.getByText(/^You logged Pasta at/)).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Where' })).not.toBeInTheDocument()
  })

  it('can get another kitchen with "Try again", when the first try was not logged', async () => {
    const onLog = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(answer)
    const user = await logPasta(onLog)

    await user.click(radio('Cabin kitchen'))
    await user.click(button('Try again'))
    expect(onLog.mock.calls.map(([body]) => body.roomIds)).toEqual([[1], [2]])
  })
})

describe('a chore of one room', () => {
  it('has no "Where": the API knows its room', async () => {
    const chore = { ...toilet, name: 'Tidy the office', roomScope: 'room', roomId: 6 }
    const { onLog, user } = openSheet({ chore })

    expect(screen.queryByRole('group', { name: 'Where' })).not.toBeInTheDocument()
    await user.click(button(/^Log it, \+4.pts$/))
    expect(onLog).toHaveBeenCalledWith({ quantity: 1 })
  })
})
