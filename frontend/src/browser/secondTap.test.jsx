// A double tap on a button that goes away never hits what is there after it,
// through the whole app with a fake API. tapAt(button, x, y) taps a place.

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { markLogin } from '../auth/loginMark'
import {
  alpInFlat,
  emptyChart,
  findMessage,
  mockApi,
  renderApp,
  sentBodies,
  tapAt,
} from '../test/helpers'
import { houseWithFloors } from '../test/homes'
import { ignoreSecondTaps } from './secondTap'

const admin = { ...alpInFlat, role: 'admin' }

function makeChore(id, name, more) {
  return {
    id,
    name,
    basePoints: 2,
    priority: 'low',
    hasOptions: false,
    requiresComment: false,
    membersAddOptions: false,
    category: null,
    options: [],
    ...more,
  }
}

const dishes = makeChore(10, 'Dishes')
const vacuum = makeChore(12, 'Vacuum')
const gym = makeChore(11, 'Gym', {
  hasOptions: true,
  options: [
    { id: 5, label: 'Push', points: 4, isActive: true },
    { id: 6, label: 'Pull', points: 6, isActive: true },
  ],
})

function logOf(task, id) {
  const now = new Date().toISOString()
  return {
    id,
    task: { id: task.id, name: task.name },
    option: null,
    quantity: 1,
    comment: null,
    user: { id: 1, username: 'Alp' },
    pointsEarned: 2,
    completedAt: now,
    createdAt: now,
  }
}

const logged = (task, id = 99) => ({ status: 201, body: { completion: logOf(task, id) } })

let stop
let now

beforeEach(() => {
  stop = ignoreSecondTaps()
  now = Date.now()
  vi.spyOn(Date, 'now').mockImplementation(() => now)
})

afterEach(() => stop())

function setUp({ user = alpInFlat, path = '/', routes: extra = {} } = {}) {
  markLogin()
  const routes = {
    'GET /api/auth/me': { body: { user } },
    'GET /api/tasks': { body: { tasks: [dishes, gym, vacuum] } },
    'GET /api/tasks/archived': { body: { tasks: [dishes, vacuum] } },
    'GET /api/categories': { body: { categories: [] } },
    'POST /api/tasks/10/complete': logged(dishes),
    'POST /api/tasks/11/complete': logged(gym),
    'POST /api/tasks/12/complete': logged(vacuum),
    ...extra,
  }
  const fetchMock = mockApi(routes)
  renderApp(path)
  return { routes, fetchMock }
}

const button = (name) => screen.findByRole('button', { name })
// A button of 44 px, with its top at y.
const standsAt = (element, y) => {
  element.getBoundingClientRect = () => new DOMRect(278, y, 44, 44)
}
const sheetClosed = () =>
  waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

describe('a sheet', () => {
  it('a double tap on the check of a chore opens the sheet, and picks nothing in it', async () => {
    const { fetchMock } = setUp()

    tapAt(await button('Log Gym'), 300, 500)
    tapAt(within(screen.getByRole('dialog')).getByRole('button', { name: /Push/ }), 302, 498)

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toHaveLength(0)
  })

  it('a double tap on an option logs it once, and nothing on the page behind it', async () => {
    const { fetchMock } = setUp()
    tapAt(await button('Log Gym'), 300, 500)
    now += 2000

    tapAt(await button(/Push/), 200, 600)
    await sheetClosed()
    now += 200
    tapAt(screen.getByRole('button', { name: 'Log Vacuum' }), 200, 600)

    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toHaveLength(1)
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/12/complete')).toHaveLength(0)
  })

  it('a quick tap at another place counts at once after a sheet opens or closes', async () => {
    const { fetchMock } = setUp()

    tapAt(await button('Log Gym'), 300, 300)
    now += 100
    tapAt(await button(/Push/), 200, 600)
    await sheetClosed()
    now += 100
    tapAt(screen.getByRole('button', { name: 'Log Vacuum' }), 300, 200)

    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toHaveLength(1)
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', '/api/tasks/12/complete')).toHaveLength(1),
    )
  })

  it('a double tap on the close button opens no chore behind it', async () => {
    setUp()
    tapAt(await button('More for Dishes'), 350, 300)
    now += 2000

    tapAt(await button('Close'), 350, 250)
    await sheetClosed()
    const name = screen.getByRole('link', { name: /Dishes/ })
    tapAt(name, 350, 250)
    expect(name).toBeInTheDocument()

    // A moment later, the same place is a new tap.
    now += 600
    tapAt(screen.getByRole('button', { name: 'More for Dishes' }), 350, 250)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('counts from the answer when the answer is slow', async () => {
    let answer
    const { fetchMock } = setUp({
      routes: {
        'POST /api/tasks/11/complete': () => new Promise((resolve) => (answer = resolve)),
      },
    })
    tapAt(await button('Log Gym'), 300, 300)
    tapAt(await button(/Push/), 200, 600)

    now += 5000
    await act(async () => answer(logged(gym)))
    await sheetClosed()
    now += 300
    tapAt(screen.getByRole('button', { name: 'Log Vacuum' }), 200, 600)

    expect(sentBodies(fetchMock, 'POST', '/api/tasks/12/complete')).toHaveLength(0)
  })
})

describe('Undo after a log', () => {
  it('a double tap on the check never hits Undo, and an aimed tap on Undo counts at once', async () => {
    const { routes, fetchMock } = setUp()
    routes['DELETE /api/completions/99'] = { body: { message: 'Completion deleted.' } }

    // Undo stands at the left of the check: their edges, and then the middle of Undo.
    tapAt(await button('Log Dishes'), 348, 300)
    const undo = await button('Undo Dishes')
    tapAt(undo, 325, 300)
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/99')).toHaveLength(0)

    tapAt(undo, 296, 300)
    expect(await findMessage('status', 'Removed Dishes')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/99')).toHaveLength(1)
  })

  it('a double tap on Undo does not open the form of "⋯"', async () => {
    const { routes } = setUp()
    routes['DELETE /api/completions/99'] = { body: { message: 'Completion deleted.' } }

    tapAt(await button('Log Dishes'), 348, 300)
    tapAt(await button('Undo Dishes'), 296, 300)
    tapAt(await button('More for Dishes'), 296, 300)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('a double tap on Remove on History takes one log, and does not ask about the next one', async () => {
    const logs = [logOf(dishes, 2), logOf(dishes, 1)]
    const { fetchMock } = setUp({
      path: '/history?chart=all',
      routes: {
        'GET /api/stats/chart?period=all': { body: emptyChart({ period: 'all' }) },
        'GET /api/completions/page': { body: { completions: logs, next: null } },
        'GET /api/group': { body: { group: { ...alpInFlat.group, members: [] } } },
        'DELETE /api/completions/1': { body: { message: 'Completion deleted.' } },
        'DELETE /api/completions/2': { body: { message: 'Completion deleted.' } },
      },
    })

    tapAt(await screen.findByRole('button', { name: 'Edit list' }), 350, 100)
    tapAt(screen.getAllByRole('button', { name: /^Change/ })[0], 350, 300)
    tapAt(screen.getByRole('button', { name: 'Remove' }), 180, 400)
    // The question has its own Remove at the same place: a double tap only opens it.
    tapAt(screen.getByRole('button', { name: 'Remove' }), 180, 400)
    expect(screen.getByText(/^Remove your/)).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/2')).toHaveLength(0)

    tapAt(screen.getByRole('button', { name: 'Remove' }), 80, 400)
    await findMessage('status', 'Removed Dishes')
    // The next log moved up under the finger.
    tapAt(screen.getByRole('button', { name: /^Change/ }), 80, 400)

    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/2')).toHaveLength(1)
    expect(screen.queryByText('Which day was it?')).not.toBeInTheDocument()
    expect(screen.queryByText(/^Remove your/)).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/1')).toHaveLength(0)
  })
})

describe('a list whose rows move up', () => {
  // The API with a real list: what it changes is gone from the next answer.
  function setUpEditing() {
    const { routes, fetchMock } = setUp({ user: admin })
    const archive = () => {
      routes['GET /api/tasks'] = { body: { tasks: [vacuum] } }
      return { body: { task: dishes } }
    }
    const bringBack = () => {
      routes['GET /api/tasks/archived'] = { body: { tasks: [vacuum] } }
      return { body: { task: dishes } }
    }
    routes['GET /api/tasks'] = { body: { tasks: [dishes, vacuum] } }
    routes['PATCH /api/tasks/10/archive'] = archive
    routes['PATCH /api/tasks/12/archive'] = { body: { task: vacuum } }
    routes['PATCH /api/tasks/10/reactivate'] = bringBack
    routes['PATCH /api/tasks/12/reactivate'] = { body: { task: vacuum } }
    return fetchMock
  }

  it('a double tap on Archive does not bring the chore back', async () => {
    const fetchMock = setUpEditing()
    tapAt(await button('Edit list'), 300, 100)

    tapAt(await button('Archive Dishes'), 350, 300)
    // The chore stays in its place, with another button under the finger.
    tapAt(await button('Bring back Dishes'), 350, 300)

    expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/10/archive')).toHaveLength(1)
    expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/10/reactivate')).toHaveLength(0)
  })

  it('a double tap on "Bring back" takes one chore', async () => {
    const fetchMock = setUpEditing()
    tapAt(await button('Edit list'), 300, 100)
    fireEvent.click(await screen.findByRole('radio', { name: 'Archived' }))

    const bringBack = await button('Bring back Dishes')
    tapAt(bringBack, 300, 300)
    await waitFor(() => expect(bringBack).not.toBeInTheDocument())
    tapAt(screen.getByRole('button', { name: 'Bring back Vacuum' }), 300, 300)

    expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/10/reactivate')).toHaveLength(1)
    expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/12/reactivate')).toHaveLength(0)
  })
})

describe('a page that scrolls under the finger', () => {
  // jsdom draws nothing: the test says what is under the finger now.
  function setUnderFinger(element) {
    document.elementFromPoint = () => element
  }

  it('a double tap on "Add a floor" does not remove a floor', async () => {
    setUp({
      user: admin,
      path: { pathname: '/keep-trial', state: { asksRooms: true } },
      routes: { 'GET /api/rooms': { body: houseWithFloors } },
    })
    const add = await button('Add a floor')
    tapAt(add, 340, 700)
    const remove = await button('Remove floor Basement')
    // The new floor came into view, and its "Remove floor" stands where "Add a floor" was. That one
    // is still on the page.
    expect(add).toBeInTheDocument()
    setUnderFinger(remove)
    fireEvent.scroll(document)
    now += 200
    fireEvent.click(remove, { clientX: 341, clientY: 702, detail: 1 })
    expect(remove).toBeInTheDocument()

    now += 400
    fireEvent.click(remove, { clientX: 341, clientY: 702, detail: 1 })
    expect(remove).not.toBeInTheDocument()
  })

  it('counts a tap after the finger itself scrolled the list', async () => {
    const { fetchMock } = setUp()
    tapAt(await button('Log Dishes'), 300, 300)
    fireEvent.pointerCancel(document.body)

    const next = screen.getByRole('button', { name: 'Log Vacuum' })
    setUnderFinger(next)
    now += 200
    fireEvent.click(next, { clientX: 300, clientY: 300, detail: 1 })

    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', '/api/tasks/12/complete')).toHaveLength(1),
    )
  })
})

describe('a fast tap with an aim', () => {
  it('counts on the button beside the first one, when nothing moved', async () => {
    const { fetchMock } = setUp()
    const first = await button('Log Dishes')
    const next = screen.getByRole('button', { name: 'Log Vacuum' })

    tapAt(first, 300, 300)
    // tapAt says that the tapped one is under the finger, so the first is still in its place.
    now += 100
    document.elementFromPoint = () => first
    fireEvent.click(next, { clientX: 300, clientY: 340, detail: 1 })

    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', '/api/tasks/12/complete')).toHaveLength(1),
    )
  })

  // In the small rows, Undo takes the place of the check after a log, and the next check is a
  // thumb away: it stood there before, so the tap is aimed at it.
  it('counts on the next button when only the first one changed', async () => {
    const { fetchMock } = setUp()
    const first = await button('Log Dishes')
    const next = screen.getByRole('button', { name: 'Log Vacuum' })
    standsAt(first, 278)
    standsAt(next, 330)
    document.elementFromPoint = (x, y) => (y < 326 ? first : next)
    fireEvent.click(first, { clientX: 300, clientY: 310, detail: 1 })

    document.elementFromPoint = (x, y) => (y < 326 ? document.body : next)
    now += 200
    fireEvent.click(next, { clientX: 300, clientY: 340, detail: 1 })

    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', '/api/tasks/12/complete')).toHaveLength(1),
    )
  })

  it('does not count on a button that the first one covered', async () => {
    const { fetchMock } = setUp()
    const first = await button('Log Dishes')
    const behind = screen.getByRole('button', { name: 'Log Vacuum' })
    standsAt(first, 278)
    standsAt(behind, 290)
    document.elementFromPoint = () => first
    fireEvent.click(first, { clientX: 300, clientY: 310, detail: 1 })

    document.elementFromPoint = () => behind
    now += 200
    fireEvent.click(behind, { clientX: 300, clientY: 312, detail: 1 })

    await screen.findByRole('button', { name: /Undo/ })
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/12/complete')).toHaveLength(0)
  })

  it('on a name counts 0.4 seconds after the sheet opened under it', async () => {
    const { fetchMock } = setUp()

    tapAt(await button('Log Gym'), 300, 500)
    now += 400
    tapAt(within(screen.getByRole('dialog')).getByRole('button', { name: /Push/ }), 302, 498)

    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toHaveLength(1),
    )
  })
})

it('leaves the keyboard and a fast second tap on the same button alone', async () => {
  setUp()

  tapAt(await button('More for Dishes'), 350, 300)
  now += 2000
  const oneMore = screen.getByRole('button', { name: 'One more' })
  tapAt(oneMore, 200, 400)
  tapAt(oneMore, 200, 400)

  expect(screen.getByLabelText('How many')).toHaveTextContent('3')
})
