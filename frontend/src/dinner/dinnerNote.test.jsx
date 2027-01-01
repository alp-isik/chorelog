import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  alpInFlat,
  findMessage,
  mockApi,
  onAComputer,
  onAPhone,
  renderApp,
  sentBodies,
} from '../test/helpers'

const NOW = new Date('2026-12-10T18:00:00Z')

function option(id, label, kindKey, changes = {}) {
  return {
    id,
    label,
    kindKey,
    parentId: null,
    points: 3,
    isActive: true,
    followsPoints: true,
    timesLately: 0,
    lastLoggedAt: null,
    ...changes,
  }
}

const dinner = {
  id: 7,
  name: 'Make dinner',
  basePoints: 3,
  priority: 'medium',
  hasOptions: true,
  membersAddOptions: true,
  requiresComment: false,
  category: null,
  roomScope: 'none',
  roomKind: null,
  roomId: null,
  options: [
    option(1, 'Pasta', 'pasta'),
    option(2, 'Pizza', 'pizza'),
    option(3, 'Soup and noodles', 'soup'),
    option(4, 'Carbonara', null, { parentId: 1 }),
  ],
  lastLoggedAt: null,
  lastLoggedBy: null,
  lastByRoom: [],
  peopleToday: [],
  myLogsToday: [],
  othersToday: [],
}
const dishes = { ...dinner, id: 8, name: 'Clean up after dinner', hasOptions: false, options: [] }

const YESTERDAY = 'GET /api/tasks/7/completions?from=2026-12-09&to=2026-12-09'

function logOf(kind, changes = {}) {
  return {
    id: 50,
    quantity: 1,
    comment: null,
    pointsEarned: 6,
    completedAt: NOW.toISOString(),
    option: { id: kind.id, label: kind.label },
    rooms: [],
    task: { id: 7, name: 'Make dinner', roomScope: 'none' },
    user: { id: 1, username: 'Alp' },
    ...changes,
  }
}

let routes
let tasks

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  onAComputer()
  localStorage.setItem('chorelog.login', '1')
  tasks = [dinner, dishes]
  routes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/tasks': () => ({ body: { tasks } }),
    [YESTERDAY]: {
      body: {
        completions: [logOf(dinner.options[1], { user: { id: 2, username: 'Linn' } })],
        next: null,
      },
    },
    'POST /api/tasks/7/complete': (options) => {
      const { selectedOptionId } = JSON.parse(options.body)
      const kind = dinner.options.find(({ id }) => id === selectedOptionId)
      const log = logOf(kind)
      tasks = [{ ...dinner, myLogsToday: [log], lastLoggedAt: log.completedAt }, dishes]
      return { status: 201, body: { completion: log, sameDay: null } }
    },
  }
})

afterEach(() => {
  vi.useRealTimers()
})

const findNote = () => screen.findByRole('region', { name: "Tonight's dinner" })
const kindIn = (note, name) => within(note).getByRole('button', { name })

describe("Tonight's dinner on a wide window", () => {
  it('shows the kinds, without the dishes, and who made what yesterday', async () => {
    mockApi(routes)
    renderApp()
    const note = await findNote()

    const kinds = within(note)
      .getAllByRole('button')
      .map((button) => button.textContent)
    expect(kinds).toEqual(['Pasta', 'Pizza', 'Soup and noodles', 'Something else'])
    expect(note).toHaveTextContent('Yesterday: Pizza, Linn')
  })

  it('logs a kind for today with one click, and a double click logs it once', async () => {
    const fetchMock = mockApi(routes)
    renderApp()
    const note = await findNote()

    fireEvent.click(kindIn(note, 'Pasta'))
    fireEvent.click(kindIn(note, 'Pasta'))

    await waitFor(() => expect(note).toHaveTextContent('You logged Pasta at'))
    // The second click of a double click, after a fast answer.
    fireEvent.click(kindIn(note, 'Pasta'), { detail: 2 })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/7/complete')).toEqual([
      { selectedOptionId: 1 },
    ])
    expect(kindIn(note, 'Pasta')).toHaveAttribute('aria-pressed', 'true')
  })

  it('asks for the dish with a click on the kind that you logged, and puts it on that log', async () => {
    routes['PATCH /api/completions/50'] = () => {
      const log = logOf(dinner.options[3])
      tasks = [{ ...dinner, myLogsToday: [log] }, dishes]
      return { body: { completion: log, sameDay: null } }
    }
    const fetchMock = mockApi(routes)
    renderApp()
    const note = await findNote()
    fireEvent.click(kindIn(note, 'Pasta'))
    await waitFor(() => expect(note).toHaveTextContent('You logged Pasta at'))

    fireEvent.click(kindIn(note, 'Pasta'))
    const sheet = await screen.findByRole('dialog', { name: 'Pasta' })
    fireEvent.click(within(sheet).getByRole('button', { name: /^Carbonara/ }))

    await waitFor(() => expect(note).toHaveTextContent('You logged Carbonara at'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(note).not.toHaveTextContent('You logged Pasta')
    expect(sentBodies(fetchMock, 'PATCH', '/api/completions/50')).toEqual([{ selectedOptionId: 4 }])
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/7/complete')).toHaveLength(1)
  })

  it('changes nothing with "Just pasta" when that is what you logged', async () => {
    tasks = [{ ...dinner, myLogsToday: [logOf(dinner.options[0])] }, dishes]
    const fetchMock = mockApi(routes)
    renderApp()
    const note = await findNote()

    fireEvent.click(kindIn(note, 'Pasta'))
    const sheet = await screen.findByRole('dialog', { name: 'Pasta' })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Just pasta' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(note).toHaveTextContent('You logged Pasta at')
    expect(sentBodies(fetchMock, 'PATCH', '/api/completions/50')).toEqual([])
  })

  it('does nothing with a click on the kind that you logged when it has no dishes', async () => {
    tasks = [{ ...dinner, myLogsToday: [logOf(dinner.options[1])] }, dishes]
    const fetchMock = mockApi(routes)
    renderApp()
    const note = await findNote()

    fireEvent.click(kindIn(note, 'Pizza'))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/completions/50')).toEqual([])
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/7/complete')).toEqual([])
  })

  it('corrects your dinner of today with another kind, and makes no second log', async () => {
    tasks = [{ ...dinner, myLogsToday: [logOf(dinner.options[0])] }, dishes]
    routes['PATCH /api/completions/50'] = () => {
      const log = logOf(dinner.options[1])
      tasks = [{ ...dinner, myLogsToday: [log] }, dishes]
      return { body: { completion: log, sameDay: null } }
    }
    const fetchMock = mockApi(routes)
    renderApp()
    const note = await findNote()

    fireEvent.click(kindIn(note, 'Pizza'))

    await waitFor(() => expect(note).toHaveTextContent('You logged Pizza at'))
    await findMessage('status', 'Changed dinner to Pizza.')
    expect(sentBodies(fetchMock, 'PATCH', '/api/completions/50')).toEqual([{ selectedOptionId: 2 }])
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/7/complete')).toEqual([])
  })

  it('marks the kind of a dish', async () => {
    tasks = [{ ...dinner, myLogsToday: [logOf(dinner.options[3])] }, dishes]
    mockApi(routes)
    renderApp()
    const note = await findNote()

    expect(note).toHaveTextContent('You logged Carbonara at')
    expect(kindIn(note, 'Pasta')).toHaveAttribute('aria-pressed', 'true')
  })

  it('takes the dinner back with Undo', async () => {
    tasks = [{ ...dinner, myLogsToday: [logOf(dinner.options[0])] }, dishes]
    routes['DELETE /api/completions/50'] = () => {
      tasks = [dinner, dishes]
      return { status: 204, body: null }
    }
    mockApi(routes)
    renderApp()
    const note = await findNote()

    fireEvent.click(kindIn(note, 'Undo Make dinner'))

    await findMessage('status', 'Removed Make dinner: Pasta')
    await waitFor(() => expect(note).not.toHaveTextContent('You logged'))
    expect(kindIn(note, 'Pasta')).toHaveAttribute('aria-pressed', 'false')
  })

  it('says "Not logged" without a connection, and "Try again" sends the same kind', async () => {
    const works = routes['POST /api/tasks/7/complete']
    routes['POST /api/tasks/7/complete'] = () => {
      throw new TypeError('Failed to fetch')
    }
    const fetchMock = mockApi(routes)
    renderApp()
    const note = await findNote()

    fireEvent.click(kindIn(note, 'Pizza'))
    await waitFor(() => expect(note).toHaveTextContent('Not logged: no connection.'))

    routes['POST /api/tasks/7/complete'] = works
    await act(async () => fireEvent.click(kindIn(note, 'Try again Make dinner')))
    await waitFor(() => expect(note).toHaveTextContent('You logged Pizza at'))
    const sent = sentBodies(fetchMock, 'POST', '/api/tasks/7/complete')
    expect(sent.map(({ selectedOptionId }) => selectedOptionId)).toEqual([2, 2])
  })

  it('opens the log sheet for a kind of a fixed list, and logs nothing yet', async () => {
    tasks = [{ ...dinner, membersAddOptions: false }, dishes]
    const fetchMock = mockApi(routes)
    renderApp()
    const note = await findNote()

    fireEvent.click(kindIn(note, 'Pasta'))

    expect(await screen.findByRole('dialog')).toHaveTextContent('Make dinner')
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/7/complete')).toEqual([])
  })

  it('asks for the dish of another kind on a fixed list, and corrects the log that is there', async () => {
    const fixed = {
      ...dinner,
      membersAddOptions: false,
      options: [...dinner.options, option(5, 'Margherita', null, { parentId: 2 })],
    }
    tasks = [{ ...fixed, myLogsToday: [logOf(dinner.options[0])] }, dishes]
    routes['PATCH /api/completions/50'] = () => {
      const log = logOf(fixed.options[4])
      tasks = [{ ...fixed, myLogsToday: [log] }, dishes]
      return { body: { completion: log, sameDay: null } }
    }
    const fetchMock = mockApi(routes)
    renderApp()
    const note = await findNote()

    fireEvent.click(kindIn(note, 'Pizza'))
    const sheet = await screen.findByRole('dialog', { name: 'Pizza' })
    expect(sentBodies(fetchMock, 'PATCH', '/api/completions/50')).toEqual([])
    // The day, the amount and the note of the log stay as they are.
    expect(within(sheet).queryByText('Another day, amount or note')).not.toBeInTheDocument()
    fireEvent.click(within(sheet).getByRole('button', { name: /^Margherita/ }))

    await waitFor(() => expect(note).toHaveTextContent('You logged Margherita at'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sentBodies(fetchMock, 'PATCH', '/api/completions/50')).toEqual([{ selectedOptionId: 5 }])
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/7/complete')).toEqual([])
  })

  it('keeps the sheet open when the dish was not saved, and says that the old one is', async () => {
    tasks = [
      { ...dinner, membersAddOptions: false, myLogsToday: [logOf(dinner.options[1])] },
      dishes,
    ]
    routes['PATCH /api/completions/50'] = () => {
      throw new TypeError('Failed to fetch')
    }
    const fetchMock = mockApi(routes)
    renderApp()
    const note = await findNote()

    fireEvent.click(kindIn(note, 'Pasta'))
    const sheet = await screen.findByRole('dialog', { name: 'Pasta' })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Just pasta' }))

    await waitFor(() => expect(sheet).toHaveTextContent('Not changed: no connection.'))
    expect(sheet).toHaveTextContent('You logged Pizza at')
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/7/complete')).toEqual([])
  })

  it('opens the log sheet for something else', async () => {
    mockApi(routes)
    renderApp()
    const note = await findNote()

    fireEvent.click(kindIn(note, 'Something else'))

    expect(await screen.findByRole('dialog')).toHaveTextContent('Make dinner')
  })

  it('is not there on a phone, where the list has the chore', async () => {
    onAPhone()
    const fetchMock = mockApi(routes)
    renderApp()

    expect(
      (await screen.findAllByRole('button', { name: 'Log Make dinner' })).length,
    ).toBeGreaterThan(0)
    expect(screen.queryByRole('region', { name: "Tonight's dinner" })).not.toBeInTheDocument()
    // Nor does the phone load what only the note shows.
    expect(fetchMock.mock.calls.map(([url]) => `GET ${url}`)).not.toContain(YESTERDAY)
  })

  it('is not there in a home without a list of dinners', async () => {
    tasks = [dishes, { ...dinner, hasOptions: false, options: [] }]
    mockApi(routes)
    renderApp()

    await screen.findAllByText('Clean up after dinner')
    expect(screen.queryByRole('region', { name: "Tonight's dinner" })).not.toBeInTheDocument()
  })
})
