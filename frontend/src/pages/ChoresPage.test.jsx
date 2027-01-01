// The Chores page: the chore list, logging and undo, through the whole app
// with a fake API.

import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies, sentIds } from '../test/helpers'
import { dayBefore, dayKey } from '../time/time'

const kitchen = { id: 1, name: 'Kitchen' }

const dishes = {
  id: 10,
  name: 'Dishes',
  basePoints: 2,
  priority: 'medium',
  hasOptions: false,
  requiresComment: false,
  category: kitchen,
  options: [],
}

const fixSomething = {
  id: 12,
  name: 'Fix something',
  basePoints: 5,
  priority: 'high',
  hasOptions: false,
  requiresComment: true,
  category: kitchen,
  options: [],
}

// Gym: options, so a tap on the row opens the sheet. Legs is archived.
const gym = {
  id: 11,
  name: 'Gym',
  basePoints: 0,
  priority: 'low',
  hasOptions: true,
  requiresComment: false,
  membersAddOptions: false,
  category: null,
  options: [
    { id: 5, label: 'Push', points: 4, isActive: true },
    { id: 6, label: 'Pull', points: 6, isActive: true },
    { id: 7, label: 'Legs', points: 9, isActive: false },
    { id: 8, label: 'Core', points: 5, isActive: true },
    { id: 9, label: 'Arms', points: 5, isActive: true },
    { id: 15, label: 'Back', points: 5, isActive: true },
  ],
}

const HOUR_MS = 60 * 60 * 1000

function makeLog(id, user, createdHoursAgo) {
  const createdAt = new Date(Date.now() - createdHoursAgo * HOUR_MS).toISOString()
  return {
    id,
    task: { id: 10, name: 'Dishes' },
    option: null,
    quantity: 1,
    comment: null,
    user: { id: user.id, username: user.username },
    pointsEarned: 4,
    completedAt: createdAt,
    createdAt,
  }
}

const mia = { id: 2, username: 'Mia' }

// A log of a chore, a day ago, for "Your usual".
function usualLog(id, task, user) {
  return { ...makeLog(id, user, 24), task: { id: task.id, name: task.name } }
}

// The API sorts by category name, with no category first.
// tasksAnswer: a different answer for GET /api/tasks, like an error.
function setUp({
  user = alpInFlat,
  tasks = [gym, dishes, fixSomething],
  tasksAnswer = { body: { tasks } },
  monthLogs = [],
  routes: extra = {},
} = {}) {
  markLogin()
  const routes = {
    'GET /api/auth/me': { body: { user } },
    'GET /api/tasks': tasksAnswer,
    'GET /api/completions?days=30': { body: { completions: monthLogs } },
    ...extra,
  }
  const fetchMock = mockApi(routes)
  renderApp('/')
  return { routes, fetchMock, user: userEvent.setup() }
}

// sameDay: the last other log of the chore on that day, or undefined.
function completionFor(task, pointsEarned, { id = 99, option = null, completedAt, sameDay } = {}) {
  const completion = {
    id,
    task,
    option,
    quantity: 1,
    comment: null,
    pointsEarned,
    completedAt: completedAt ?? new Date().toISOString(),
  }
  return { status: 201, body: { completion, sameDay } }
}

// A clock that moves only when the test says so. A second tap on a chore
// within a second is ignored, so a test that logs it again moves past that.
function fakeClock() {
  let now = Date.now()
  vi.spyOn(Date, 'now').mockImplementation(() => now)
  return { pass: (ms) => (now += ms) }
}

// Opens a chore's log sheet.
async function openSheet(user, name) {
  await user.click(await screen.findByRole('button', { name: `Log ${name}` }))
  return screen.getByRole('dialog', { name })
}

// Opens the form of a simple chore with "⋯".
async function openForm(user, name) {
  await user.click(await screen.findByRole('button', { name: `More for ${name}` }))
  return screen.getByRole('dialog', { name })
}

function pointsLoadCount(fetchMock) {
  return sentBodies(fetchMock, 'GET', '/api/group/points?period=month').length
}

// The search is behind its icon: a tap opens the field.
async function openSearch(user) {
  await user.click(await screen.findByRole('button', { name: 'Search chores' }))
  return screen.getByRole('searchbox', { name: 'Search chores' })
}

// The row of places over the chores.
const showRow = async () => within(await screen.findByRole('group', { name: 'Show chores' }))
const choicesOf = (row) => row.getAllByRole('radio').map((radio) => radio.parentElement.textContent)
const picked = async () => (await showRow()).getByRole('radio', { checked: true })
const show = async (user, name) => user.click((await showRow()).getByRole('radio', { name }))

describe('chore list', () => {
  it('groups chores by category with "Other" last, and shows their points', async () => {
    setUp()

    // The page heading (h1), then one h2 per category.
    await screen.findByRole('heading', { name: 'Kitchen' })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Chores')
    const headings = screen.getAllByRole('heading', { level: 2 })
    expect(headings.map((heading) => heading.textContent)).toEqual(['Kitchen', 'Other'])
    // 2 points x medium (2), 5 x high (3), options 4 and 6 x low (1); Legs is archived.
    expect(screen.getByRole('link', { name: 'Dishes 4 pts' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Fix something 15 pts' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Gym 4–6 pts' })).toBeInTheDocument()
  })

  it('shows one category at a time, and all again', async () => {
    const bathroom = { id: 2, name: 'Bathroom' }
    const shower = { ...dishes, id: 13, name: 'Clean the shower', category: bathroom }
    const { user } = setUp({ tasks: [gym, shower, dishes, fixSomething] })
    await screen.findByRole('heading', { name: 'Kitchen' })

    expect(choicesOf(await showRow())).toEqual([
      'All',
      'Bathroom',
      'Kitchen',
      'Other',
      'Not done in a while',
    ])
    expect(await picked()).toHaveAccessibleName('All')

    await show(user, 'Bathroom')
    expect(await picked()).toHaveAccessibleName('Bathroom')
    // Only the row says what shows.
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Chores$/)
    expect(screen.queryByRole('heading', { name: 'Bathroom' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log Clean the shower' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log Dishes' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Kitchen' })).not.toBeInTheDocument()

    await show(user, 'Other')
    expect(screen.getByRole('button', { name: 'Log Gym' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log Dishes' })).not.toBeInTheDocument()

    await show(user, 'All')
    expect(screen.getByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log Gym' })).toBeInTheDocument()
  })

  it('picks with the arrow keys', async () => {
    const { user } = setUp()
    await screen.findByRole('heading', { name: 'Kitchen' })

    const all = await picked()
    act(() => all.focus())
    await user.keyboard('{ArrowRight}')

    expect(await picked()).toHaveAccessibleName('Kitchen')
    expect(await picked()).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Log Gym' })).not.toBeInTheDocument()
  })

  it('says in a picked category who did each chore last, with everybody of that day', async () => {
    const lastLog = {
      lastLoggedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
      lastLoggedBy: { id: 2, username: 'Mia' },
      lastLoggedOthers: [{ userId: 1, username: 'Alp' }],
    }
    const pans = { ...dishes, id: 14, name: 'Pans', lastLoggedAt: null, lastLoggedBy: null }
    const { user } = setUp({
      tasks: [{ ...dishes, ...lastLog }, pans, { ...dishes, id: 15, category: null }],
    })
    const row = async (name) => (await screen.findAllByRole('link', { name }))[0]
    expect(await row(/^Dishes/)).not.toHaveTextContent('days ago')

    await user.click(screen.getByRole('radio', { name: 'Kitchen' }))
    expect(await row(/^Dishes/)).toHaveTextContent('You, Mia, 3 days ago')
    expect(await row(/^Pans/)).toHaveTextContent('Never logged')
  })

  it('does not offer the only category, and has no choices for one chore', async () => {
    setUp({ tasks: [dishes, fixSomething] })
    expect(choicesOf(await showRow())).toEqual(['All', 'Not done in a while'])
    cleanup()

    setUp({ tasks: [dishes] })
    await screen.findByRole('button', { name: 'Log Dishes' })
    expect(screen.queryByRole('group', { name: 'Show chores' })).not.toBeInTheDocument()
  })

  it('names who can add it also when the household hides the points', async () => {
    const group = { ...alpInFlat.group, pointsHidden: true }
    const members = [
      { id: 2, username: 'Mia', role: 'owner', color: 'green' },
      { id: 1, username: 'Alp', role: 'member', color: 'blue' },
    ]
    const { user } = setUp({
      routes: {
        'GET /api/auth/me': { body: { user: { ...alpInFlat, group } } },
        'GET /api/group': { body: { group: { ...group, inviteCode: null, members } } },
      },
    })

    await user.type(await openSearch(user), 'litter')

    expect(screen.getByText('No chores match. Ask Mia to add it.')).toBeInTheDocument()
  })

  it('shows no headings when no chore has a category', async () => {
    setUp({ tasks: [{ ...dishes, category: null }] })

    await screen.findByRole('button', { name: 'Log Dishes' })
    expect(screen.queryByRole('heading', { name: 'Other' })).not.toBeInTheDocument()
  })

  it('tells a member to ask an admin when there are no chores', async () => {
    setUp({ tasks: [] })

    expect(await screen.findByText('No chores yet. Ask an admin to add some.')).toBeInTheDocument()
  })

  it('shows the error and loads again on "Try again"', async () => {
    const { routes, user } = setUp({
      tasksAnswer: { status: 503, body: { error: 'The database is not available.' } },
    })

    expect(await screen.findByText('The database is not available.')).toBeInTheDocument()
    routes['GET /api/tasks'] = { body: { tasks: [dishes] } }
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
  })
})

describe('a tap on the open Chores tab', () => {
  it('loads the list and the points again, and leaves the search as it is', async () => {
    const { routes, fetchMock, user } = setUp({ tasks: [dishes] })
    await user.type(await openSearch(user), 'dish')
    const loads = pointsLoadCount(fetchMock)

    const loggedByMia = {
      ...dishes,
      lastLoggedAt: new Date().toISOString(),
      lastLoggedBy: mia,
      peopleToday: [{ ...mia, times: 1 }],
    }
    routes['GET /api/tasks'] = { body: { tasks: [loggedByMia] } }
    await user.click(screen.getByRole('link', { name: 'Chores' }))

    expect(await screen.findByRole('link', { name: /done today by Mia/ })).toBeInTheDocument()
    expect(pointsLoadCount(fetchMock)).toBe(loads + 1)
    expect(screen.getByRole('searchbox', { name: 'Search chores' })).toHaveValue('dish')
  })
})

describe('who won last month', () => {
  const nora = { id: 2, username: 'Nora' }
  const alp = { id: 1, username: 'Alp' }
  const WINNERS = 'GET /api/group/winners'

  function openOn(
    now,
    { winners = [nora], month = '2026-12', members = [alp, nora], ...rest } = {},
  ) {
    vi.useFakeTimers({
      now: new Date(now),
      toFake: ['Date', 'setInterval', 'clearInterval'],
    })
    return setUp({
      routes: {
        [WINNERS]: { body: { timeZone: 'Europe/Oslo', months: [{ month, points: 90, winners }] } },
        'GET /api/group/points?period=month': {
          body: {
            period: 'month',
            since: null,
            timeZone: 'Europe/Oslo',
            members: members.map((member) => ({ ...member, points: 4 })),
          },
        },
        ...rest,
      },
    })
  }

  const note = async () => within(await screen.findByRole('region', { name: 'Points of everyone' }))

  afterEach(() => vi.useRealTimers())

  it("says it for the first 3 days of a month, by the household's clock, with no number", async () => {
    // 00:30 on 1 January in Oslo.
    openOn('2026-12-31T23:30:00Z')
    expect((await note()).getByText('Nora won December')).toBeInTheDocument()

    cleanup()
    // 23:30 on 3 January in Oslo.
    openOn('2027-01-03T22:30:00Z')
    expect((await note()).getByText('Nora won December')).toBeInTheDocument()
  })

  it('says nothing before and after, and does not ask', async () => {
    for (const now of ['2026-12-31T22:30:00Z', '2027-01-03T23:30:00Z']) {
      const { fetchMock } = openOn(now)
      expect((await note()).queryByText(/ won /)).not.toBeInTheDocument()
      expect(fetchMock.mock.calls.map(([url]) => url)).not.toContain('/api/group/winners')
      cleanup()
    }
  })

  it('goes from a page that stays open after the third day', async () => {
    openOn('2027-01-03T22:58:30Z')
    expect((await note()).getByText('Nora won December')).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(2 * 60 * 1000))

    expect((await note()).queryByText(/ won /)).not.toBeInTheDocument()
  })

  it('names everyone after a tie, you first', async () => {
    openOn('2027-01-02T12:00:00Z', { winners: [nora, alp] })
    expect((await note()).getByText('You and Nora won December')).toBeInTheDocument()
  })

  it.each([
    ['nobody got points last month', { month: '2026-11' }],
    ['someone who lives alone won', { winners: [alp], members: [alp] }],
    ['the winners do not load', { [WINNERS]: { status: 503, body: { error: 'Down.' } } }],
  ])('says nothing when %s', async (_, changes) => {
    openOn('2027-01-02T12:00:00Z', changes)
    expect((await note()).queryByText(/ won /)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
  })
})

describe('your usual', () => {
  // Alp: Dishes 3 times, Dust and Fix something twice, Gym once. Mia: Gym 5 times.
  const dust = { ...dishes, id: 16, name: 'Dust' }
  const tasks = [gym, dishes, dust, fixSomething]
  const monthLogs = [
    usualLog(1, dishes, alpInFlat),
    usualLog(2, dishes, alpInFlat),
    usualLog(3, dishes, alpInFlat),
    usualLog(4, fixSomething, alpInFlat),
    usualLog(5, fixSomething, alpInFlat),
    usualLog(6, gym, alpInFlat),
    ...[7, 8, 9, 10, 11].map((id) => usualLog(id, gym, mia)),
    usualLog(12, dust, alpInFlat),
    usualLog(13, dust, alpInFlat),
  ]
  const usualThree = ['Log Dishes', 'Log Dust', 'Log Fix something']

  async function usualRows(name = 'Your usual') {
    const usual = (await screen.findByRole('heading', { name })).closest('section')
    const rows = within(usual).getAllByRole('button', { name: /^Log / })
    return rows.map((row) => row.getAttribute('aria-label'))
  }

  it('shows the chores you logged at least twice on top, most first', async () => {
    setUp({ tasks, monthLogs })

    expect(await usualRows()).toEqual(usualThree)
    const headings = screen.getAllByRole('heading', { level: 2 })
    expect(headings.map((heading) => heading.textContent)).toEqual([
      'Your usual',
      'Kitchen',
      'Other',
    ])
    // They show in their category too.
    expect(screen.getAllByRole('button', { name: 'Log Dishes' })).toHaveLength(2)
  })

  it('has "All chores" over the rest when no chore has a category', async () => {
    const plainDishes = { ...dishes, category: null }
    const plainFix = { ...fixSomething, category: null }
    const plainDust = { ...dust, category: null }
    setUp({ tasks: [plainDishes, plainDust, plainFix], monthLogs })

    expect(await usualRows()).toEqual(usualThree)
    const headings = screen.getAllByRole('heading', { level: 2 })
    expect(headings.map((heading) => heading.textContent)).toEqual(['Your usual', 'All chores'])
  })

  it('is not there in a home with no logs yet', async () => {
    setUp({ monthLogs: [] })

    await screen.findByRole('heading', { name: 'Kitchen' })
    expect(screen.queryByRole('heading', { name: /usual/i })).not.toBeInTheDocument()
  })

  it('shows what the home does most while you have fewer than 3 of your own', async () => {
    const logs = [
      ...[1, 2, 3].map((id) => usualLog(id, gym, mia)),
      usualLog(4, dust, mia),
      ...[5, 6].map((id) => usualLog(id, dishes, alpInFlat)),
    ]
    const { routes, user } = setUp({ tasks, monthLogs: logs })

    // Yours first.
    const atHome = ['Log Dishes', 'Log Gym', 'Log Dust']
    expect(await usualRows('Usual at home')).toEqual(atHome)
    expect(screen.queryByRole('heading', { name: 'Your usual' })).not.toBeInTheDocument()

    routes['POST /api/tasks/16/complete'] = completionFor(dust, 4)
    await user.click(screen.getAllByRole('button', { name: 'Log Dust' })[0])
    await findMessage('status', 'Logged Dust')
    expect(await usualRows('Usual at home')).toEqual(atHome)
  })

  it('leaves out an archived chore, so it takes no place', async () => {
    const mop = { ...dishes, id: 14, name: 'Mop' }
    const logs = [
      ...monthLogs,
      usualLog(20, gym, alpInFlat),
      usualLog(21, mop, alpInFlat),
      usualLog(22, mop, alpInFlat),
    ]
    // Dishes (3 logs) is archived: Fix something, Gym and Mop (2 each) fill the 3 places.
    setUp({ tasks: [gym, fixSomething, mop], monthLogs: logs })

    expect(await usualRows()).toEqual(['Log Fix something', 'Log Gym', 'Log Mop'])
  })

  it('shows no chore until "Your usual" has loaded, so no row moves', async () => {
    let answerLogs
    const { routes } = setUp({ tasks, monthLogs })
    routes['GET /api/completions?days=30'] = () =>
      new Promise((resolve) => {
        answerLogs = resolve
      })

    expect(await screen.findByText('Loading chores…')).toBeInTheDocument()
    await waitFor(() => expect(answerLogs).toBeDefined())
    expect(screen.queryByRole('button', { name: /^Log / })).not.toBeInTheDocument()
    answerLogs({ body: { completions: monthLogs } })
    expect(await usualRows()).toEqual(usualThree)
  })

  it('hides while one category shows', async () => {
    const { user } = setUp({ tasks, monthLogs })
    await screen.findByRole('heading', { name: 'Your usual' })

    await show(user, 'Kitchen')
    expect(screen.queryByRole('heading', { name: 'Your usual' })).not.toBeInTheDocument()
  })

  it('logs in one tap, and stays the same after the log, so no row moves', async () => {
    const { routes, fetchMock, user } = setUp({ tasks, monthLogs })
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    await usualRows()

    await user.click(screen.getAllByRole('button', { name: 'Log Dishes' })[0])

    expect(await findMessage('status', 'Logged Dishes, +4 pts')).toBeInTheDocument()
    expect(pointsLoadCount(fetchMock)).toBe(2)
    expect(sentBodies(fetchMock, 'GET', '/api/completions?days=30')).toHaveLength(1)
    expect(await usualRows()).toEqual(usualThree)
  })

  it('shows 6 chores', async () => {
    const chores = [21, 22, 23, 24, 25, 26, 27].map((id) => ({
      ...dishes,
      id,
      name: `Chore ${id}`,
    }))
    const logs = chores.flatMap((chore) => [
      usualLog(chore.id * 10, chore, alpInFlat),
      usualLog(chore.id * 10 + 1, chore, alpInFlat),
    ])
    setUp({ tasks: chores, monthLogs: logs })

    expect(await usualRows()).toHaveLength(6)
  })

  it('keeps the order of the last visit until a chore is clearly ahead', async () => {
    let now = Date.now()
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const { routes, fetchMock, user } = setUp({ tasks, monthLogs })
    const loads = () => sentBodies(fetchMock, 'GET', '/api/completions?days=30').length
    expect(await usualRows()).toEqual(usualThree)

    async function leaveAndComeBack() {
      await user.click(screen.getByRole('link', { name: 'History' }))
      await screen.findByRole('heading', { level: 1, name: 'History' })
      await user.click(screen.getByRole('link', { name: 'Chores' }))
      return usualRows()
    }

    // The new logs load behind the page and move no row of this visit: they are for the next one.
    async function visitAgain(logs) {
      routes['GET /api/completions?days=30'] = { body: { completions: logs } }
      now += 10_000
      const before = loads()
      const shown = await leaveAndComeBack()
      await waitFor(() => expect(loads()).toBe(before + 1))
      await act(async () => {})
      expect(await usualRows()).toEqual(shown)
      return leaveAndComeBack()
    }

    // Fix something: 4 times, Dust 2 times, Dishes 3 times. Then 6 times: 3 more than Dishes.
    const fourFixes = [...monthLogs, ...[30, 31].map((id) => usualLog(id, fixSomething, alpInFlat))]
    expect(await visitAgain(fourFixes)).toEqual(usualThree)
    const sixFixes = [...fourFixes, ...[32, 33].map((id) => usualLog(id, fixSomething, alpInFlat))]
    expect(await visitAgain(sixFixes)).toEqual(['Log Fix something', 'Log Dishes', 'Log Dust'])
  })
})

describe('your usual during one visit', () => {
  it('moves no row when a log gets older than 30 days while the page is open', async () => {
    const now = new Date()
    vi.useFakeTimers({ now, toFake: ['Date'] })
    const dust = { ...dishes, id: 16, name: 'Dust' }
    const MONTH_HOURS = 30 * 24
    // Dust has 3 logs, and 2 of them are almost 30 days old. Dishes has 2.
    const monthLogs = [
      usualLog(1, dishes, alpInFlat),
      usualLog(2, dishes, alpInFlat),
      usualLog(3, dust, alpInFlat),
      ...[4, 5].map((id) => ({
        ...makeLog(id, alpInFlat, MONTH_HOURS - 1),
        task: { id: 16, name: 'Dust' },
      })),
      usualLog(6, fixSomething, alpInFlat),
      usualLog(7, fixSomething, alpInFlat),
    ]
    const { fetchMock, routes } = setUp({ tasks: [dishes, dust, fixSomething], monthLogs })
    const usual = async () =>
      within((await screen.findByRole('heading', { name: 'Your usual' })).closest('section'))
        .getAllByRole('button', { name: /^Log / })
        .map((check) => check.getAttribute('aria-label'))
    const before = await usual()
    expect(before[0]).toBe('Log Dust')

    vi.setSystemTime(new Date(now.getTime() + 2 * HOUR_MS))
    routes['GET /api/tasks'] = { body: { tasks: [dishes, dust, { ...fixSomething }] } }
    act(() => void window.dispatchEvent(new Event('focus')))
    await waitFor(() => expect(sentBodies(fetchMock, 'GET', '/api/tasks')).toHaveLength(2))
    await act(async () => {})

    expect(await usual()).toEqual(before)
  })
})

describe('not done in a while', () => {
  it('is there for a member: the oldest first, never logged at the end, and a log moves no row', async () => {
    const tasks = [
      { ...dishes, lastLoggedAt: '2026-12-10T10:00:00.000Z' },
      { ...fixSomething, lastLoggedAt: null },
      { ...gym, lastLoggedAt: '2026-12-01T10:00:00.000Z' },
    ]
    const { routes, user } = setUp({ tasks })
    const order = () =>
      screen.getAllByRole('button', { name: /^Log / }).map((row) => row.getAttribute('aria-label'))

    await show(user, 'Not done in a while')
    expect(order()).toEqual(['Log Gym', 'Log Dishes', 'Log Fix something'])
    const heading = screen.getByRole('heading', { name: 'Never logged' })
    expect(heading.nextElementSibling).toHaveTextContent('Fix something')
    expect(heading.nextElementSibling).not.toHaveTextContent('Dishes')
    expect(screen.getByRole('button', { name: 'Log Gym' })).toHaveAccessibleDescription(
      /^Last done/,
    )

    const loggedGym = { ...tasks[2], lastLoggedAt: new Date().toISOString() }
    routes['GET /api/tasks'] = { body: { tasks: [tasks[0], tasks[1], loggedGym] } }
    routes['POST /api/tasks/11/complete'] = completionFor(gym, 4)
    await openSheet(user, 'Gym')
    await user.click(screen.getByRole('button', { name: /Push/ }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Log Gym' })).toHaveAccessibleDescription(
        /Last done today/,
      ),
    )
    expect(order()).toEqual(['Log Gym', 'Log Dishes', 'Log Fix something'])
  })

  it('starts at 7 days: a chore of the days before is not in it', async () => {
    const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
    const { user } = setUp({
      tasks: [
        { ...dishes, lastLoggedAt: daysAgo(5) },
        { ...gym, lastLoggedAt: daysAgo(8) },
      ],
    })

    await show(user, 'Not done in a while')
    expect(screen.getByRole('button', { name: 'Log Gym' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log Dishes' })).not.toBeInTheDocument()
  })

  it('says so when every chore was done in the last days', async () => {
    const now = new Date().toISOString()
    const { user } = setUp({
      tasks: [
        { ...dishes, lastLoggedAt: now },
        { ...gym, lastLoggedAt: now },
      ],
    })

    await show(user, 'Not done in a while')
    expect(screen.getByText(/^All done in the last 7 days\./)).toBeInTheDocument()
  })
})

describe('logging a chore', () => {
  afterEach(() => vi.useRealTimers())

  it('logs a simple chore in one tap, shows the points and loads the points again', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))

    expect(await findMessage('status', 'Logged Dishes, +4 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toEqual([{}])
    expect(pointsLoadCount(fetchMock)).toBe(2)
  })

  it('keeps the focus on a Log button while it is busy, and sends one log only', async () => {
    const { routes, fetchMock, user } = setUp()
    let answerLog
    routes['POST /api/tasks/10/complete'] = () =>
      new Promise((resolve) => {
        answerLog = resolve
      })

    const logDishes = await screen.findByRole('button', { name: 'Log Dishes' })
    await user.click(logDishes)
    await user.click(logDishes)

    expect(logDishes).toHaveAttribute('aria-disabled', 'true')
    expect(logDishes).toHaveFocus()
    answerLog(completionFor(dishes, 4))
    expect(await findMessage('status', 'Logged Dishes, +4 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toHaveLength(1)
    expect(logDishes).toHaveAttribute('aria-disabled', 'false')
  })

  it('ignores more taps on the same chore for a second, so quick taps send one log', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)

    const logDishes = await screen.findByRole('button', { name: 'Log Dishes' })
    for (let tap = 0; tap < 5; tap += 1) {
      await user.click(logDishes)
    }
    expect(await findMessage('status', 'Logged Dishes, +4 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toHaveLength(1)

    // After the second has passed, a tap logs again.
    clock.pass(1000)
    await user.click(logDishes)
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toHaveLength(2),
    )
  })

  it('tries again at once when the API refused the log: no second starts without a log', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = {
      status: 429,
      body: { error: 'Too many requests. Wait a minute.' },
    }

    const logDishes = await screen.findByRole('button', { name: 'Log Dishes' })
    await user.click(logDishes)
    await findMessage('alert', 'Too many requests. Wait a minute.')
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    clock.pass(400)
    await user.click(logDishes)

    expect(await findMessage('status', 'Logged Dishes, +4 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toHaveLength(2)
  })

  it('sends one log for 10 quick taps that take longer than a second', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)

    const logDishes = await screen.findByRole('button', { name: 'Log Dishes' })
    for (let tap = 0; tap < 10; tap += 1) {
      await user.click(logDishes)
      clock.pass(150)
    }
    expect(await findMessage('status', 'Logged Dishes, +4 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toHaveLength(1)

    // Two taps that were both meant are two logs.
    clock.pass(1150)
    await user.click(logDishes)
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toHaveLength(2),
    )
  })

  it('takes an amount of at most 10, and "One more" stops at 10', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 40)

    await openForm(user, 'Dishes')
    const oneMore = screen.getByRole('button', { name: 'One more' })
    for (let tap = 0; tap < 12; tap += 1) {
      await user.click(oneMore)
    }
    expect(screen.getByLabelText('How many')).toHaveTextContent('10')
    expect(oneMore).toHaveAttribute('aria-disabled', 'true')

    await user.click(screen.getByRole('button', { name: /^Log it/ }))
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toEqual([{ quantity: 10 }]),
    )
  })

  it('opens the form of "⋯" in a dialog, and closing it logs nothing', async () => {
    const { fetchMock, user } = setUp()

    const form = await openForm(user, 'Dishes')
    await user.click(within(form).getByRole('button', { name: 'One more' }))
    expect(within(form).getByLabelText('How many')).toHaveTextContent('2')
    await user.click(within(form).getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More for Dishes' })).toHaveFocus()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toHaveLength(0)
  })

  it('closes the form after a log, with the focus on "⋯" again', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 8)

    const form = await openForm(user, 'Dishes')
    await user.click(within(form).getByRole('button', { name: 'One more' }))
    await user.click(within(form).getByRole('button', { name: /^Log it, \+8\spts$/ }))

    expect(await findMessage('status', 'Logged Dishes, +8 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toEqual([{ quantity: 2 }])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More for Dishes' })).toHaveFocus()
  })

  it('shows the API error in the form and keeps it open with its values', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = {
      status: 503,
      body: { error: 'The database is not available.' },
    }

    const form = await openForm(user, 'Dishes')
    await user.type(within(form).getByLabelText('Note'), 'The big pan')
    await user.click(within(form).getByRole('button', { name: /^Log it/ }))

    expect(form).toContainElement(await findMessage('alert', 'The database is not available.'))
    expect(within(form).getByLabelText('Note')).toHaveValue('The big pan')
  })

  it('opens the day, the amount and the note with "⋯", also for a chore with a list', async () => {
    const { user } = setUp()

    const sheet = await openSheet(user, 'Gym')
    expect(within(sheet).queryByRole('group', { name: 'When' })).not.toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Close' }))

    await user.click(screen.getByRole('button', { name: 'More for Gym' }))
    const withFields = screen.getByRole('dialog', { name: 'Gym' })
    await user.click(within(withFields).getByLabelText('Yesterday'))
    expect(within(withFields).getByRole('button', { name: 'Push, 4 pts' })).toBeInTheDocument()
  })

  it('opens the sheet for a chore with options, logs the option tapped and closes', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/11/complete'] = completionFor(gym, 12)

    const sheet = await openSheet(user, 'Gym')
    expect(within(sheet).queryByText('Legs')).not.toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Another day, amount or note' }))
    await user.click(within(sheet).getByRole('button', { name: 'One more' }))
    // 2 times 6 points.
    await user.click(within(sheet).getByRole('button', { name: 'Pull, 12 pts' }))

    expect(await findMessage('status', 'Logged Gym, +12 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toEqual([
      { quantity: 2, selectedOptionId: 6 },
    ])
    // The sheet closed: the focus is back on the chore's Log button.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log Gym' })).toHaveFocus()
  })

  it('shows the API error in the sheet and keeps it open', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/11/complete'] = {
      status: 400,
      body: { error: 'This option has been archived.' },
    }

    const sheet = await openSheet(user, 'Gym')
    await user.click(within(sheet).getByRole('button', { name: 'Push, 4 pts' }))

    const message = await findMessage('alert', 'This option has been archived.')
    expect(sheet).toContainElement(message)
    expect(screen.getByRole('dialog', { name: 'Gym' })).toBeInTheDocument()
  })

  it('does not lower the amount below 1', async () => {
    const { user } = setUp()

    await openForm(user, 'Dishes')
    const oneLess = screen.getByRole('button', { name: 'One less' })
    expect(screen.getByLabelText('How many')).toHaveTextContent('1')
    expect(oneLess).toHaveAttribute('aria-disabled', 'true')

    await user.click(screen.getByRole('button', { name: 'One more' }))
    expect(screen.getByLabelText('How many')).toHaveTextContent('2')
    expect(oneLess).toHaveAttribute('aria-disabled', 'false')

    await user.click(oneLess)
    await user.click(oneLess)
    expect(screen.getByLabelText('How many')).toHaveTextContent('1')
  })

  it('opens a dialog for a chore that requires a note, and needs the note', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/12/complete'] = completionFor(fixSomething, 15)

    await openSheet(user, 'Fix something')
    await user.click(screen.getByRole('button', { name: /^Log it, \+15\spts$/ }))
    expect(await findMessage('alert', 'This chore needs a note.')).toBeInTheDocument()
    expect(screen.getByLabelText('Note (needed)')).toHaveFocus()
    expect(screen.getByLabelText('Note (needed)')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Note (needed)')).toHaveAccessibleDescription(
      'This chore needs a note.',
    )

    await user.type(screen.getByLabelText('Note (needed)'), '  The door hinge ')
    await user.click(screen.getByRole('button', { name: /^Log it, \+15\spts$/ }))

    expect(await findMessage('status', 'Logged Fix something')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/12/complete')).toEqual([
      { quantity: 1, comment: 'The door hinge' },
    ])
  })

  it('needs a note in the sheet for a chore with options that requires one', async () => {
    const { routes, fetchMock, user } = setUp({ tasks: [{ ...gym, requiresComment: true }] })
    routes['POST /api/tasks/11/complete'] = completionFor(gym, 4)

    // The fields start open, because the note is needed.
    const sheet = await openSheet(user, 'Gym')
    expect(
      within(sheet).getByRole('button', { name: 'Another day, amount or note' }),
    ).toHaveAttribute('aria-expanded', 'true')
    await user.click(within(sheet).getByRole('button', { name: 'Push, 4 pts' }))
    expect(await findMessage('alert', 'This chore needs a note.')).toBeInTheDocument()
    expect(within(sheet).getByLabelText('Note (needed)')).toHaveAttribute('aria-invalid', 'true')
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toHaveLength(0)

    await user.type(within(sheet).getByLabelText('Note (needed)'), 'Chest day')
    await user.click(within(sheet).getByRole('button', { name: 'Push, 4 pts' }))
    expect(await findMessage('status', 'Logged Gym, +4 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toEqual([
      { quantity: 1, comment: 'Chest day', selectedOptionId: 5 },
    ])
  })

  it('logs for yesterday in one more tap, as noon in Oslo, and the message says so', async () => {
    const { routes, fetchMock, user } = setUp()
    // Oslo is UTC+1 or UTC+2: its noon is 11:00 or 10:00 in UTC.
    const yesterday = dayBefore(dayKey(new Date(), 'Europe/Oslo'))
    let sent
    routes['POST /api/tasks/10/complete'] = (options) => {
      sent = JSON.parse(options.body)
      return completionFor(dishes, 4, { completedAt: sent.completedAt })
    }

    const form = await openForm(user, 'Dishes')
    expect(within(form).getByRole('radio', { name: 'Today' })).toBeChecked()
    await user.click(within(form).getByRole('radio', { name: 'Yesterday' }))
    await user.click(within(form).getByRole('button', { name: /^Log it for yesterday, \+4\spts$/ }))

    expect(await findMessage('status', 'Logged Dishes for yesterday, +4 pts')).toBeInTheDocument()
    expect(sent.quantity).toBe(1)
    expect(sent.completedAt).toMatch(new RegExp(`^${yesterday}T1[01]:00:00.000Z$`))
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toHaveLength(1)
  })

  it('logs for a picked day, needs the day, and blocks one in the future or too long ago', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-03-10T09:00:00Z') })
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4, {
      completedAt: '2026-03-04T11:00:00.000Z',
    })

    const form = await openForm(user, 'Dishes')
    await user.click(within(form).getByRole('radio', { name: 'Pick a day' }))
    const day = within(form).getByLabelText('Day')
    const logIt = within(form).getByRole('button', { name: /^Log it, \+4\spts$/ })
    expect(day).toHaveValue('')

    await user.click(logIt)
    expect(await findMessage('alert', 'Pick the day you did it.')).toBeInTheDocument()
    expect(day).toHaveAccessibleDescription('Pick the day you did it.')
    expect(day).toHaveFocus()

    // The browser blocks a day after the field's max (today) and sends nothing.
    fireEvent.change(day, { target: { value: '2099-01-01' } })
    expect(logIt).toHaveTextContent(/^Log it, \+4/)
    await user.click(logIt)
    expect(day).toBeInvalid()
    // A year typed with 2 digits is the year 26. No tap here goes through the browser's own check.
    fireEvent.change(day, { target: { value: '0026-03-04' } })
    await user.click(logIt)
    expect(
      await findMessage('alert', 'You can log a chore at most 30 days back.'),
    ).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toEqual([])

    fireEvent.change(day, { target: { value: '2026-03-04' } })
    expect(logIt).toHaveTextContent(/^Log it for (?=.*Wednesday)(?=.*4)(?=.*March).*, \+4\spts$/)
    await user.click(logIt)

    const message = await findMessage('status', 'Logged Dishes for ')
    expect(message).toHaveTextContent(/^Logged Dishes for (?=.*Wednesday)(?=.*4)(?=.*March).*\+4/)
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toEqual([
      { quantity: 1, completedAt: '2026-03-04T11:00:00.000Z' },
    ])
  })

  it('offers the day of a late log again, and never picks it by itself', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-12T09:00:00Z') })
    const trash = { ...dishes, id: 12, name: 'Trash' }
    const { routes, fetchMock, user } = setUp({ tasks: [dishes, trash] })
    for (const task of [dishes, trash]) {
      routes[`POST /api/tasks/${task.id}/complete`] = ({ body }) =>
        completionFor(task, 4, { completedAt: JSON.parse(body).completedAt })
    }
    const days = (form) =>
      within(form)
        .getAllByRole('radio')
        .map((radio) => radio.parentElement.textContent)

    let form = await openForm(user, 'Dishes')
    expect(days(form)).toEqual(['Today', 'Yesterday', 'Pick a day'])
    await user.click(within(form).getByRole('radio', { name: 'Pick a day' }))
    fireEvent.change(within(form).getByLabelText('Day'), { target: { value: '2026-12-10' } })
    await user.click(within(form).getByRole('button', { name: /^Log it for / }))
    await findMessage('status', 'Logged Dishes for ')

    form = await openForm(user, 'Trash')
    expect(days(form)).toEqual(['Today', 'Yesterday', 'Pick a day', expect.any(String)])
    const thursday = within(form).getAllByRole('radio')[3]
    expect(thursday).toHaveAccessibleName(/^(?=.*Thu)(?=.*10)(?=.*Dec)/)
    expect(within(form).getByRole('radio', { name: 'Today' })).toBeChecked()
    await user.click(thursday)
    expect(within(form).queryByLabelText('Day')).not.toBeInTheDocument()
    await user.click(within(form).getByRole('button', { name: /^Log it for .*Thursday/ }))

    await findMessage('status', 'Logged Trash for ')
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/12/complete')).toEqual([
      { quantity: 1, completedAt: '2026-12-10T11:00:00.000Z' },
    ])
  })

  it('a picked day that is today logs the time of now', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)

    const form = await openForm(user, 'Dishes')
    await user.click(within(form).getByRole('radio', { name: 'Pick a day' }))
    const today = dayKey(new Date(), 'Europe/Oslo')
    fireEvent.change(within(form).getByLabelText('Day'), { target: { value: today } })
    await user.click(within(form).getByRole('button', { name: /^Log it, \+4\spts$/ }))

    expect(await findMessage('status', 'Logged Dishes, +4 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toEqual([{ quantity: 1 }])
  })

  it('shows the API error when a log fails', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = {
      status: 503,
      body: { error: 'The database is down.' },
    }

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))

    const error = await findMessage('alert', 'The database is down.')
    expect(error.closest('li')).toContainElement(screen.getByRole('button', { name: 'Log Dishes' }))
  })

  it('takes a chore that is gone off the list, and says so at the top', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = () => {
      routes['GET /api/tasks'] = { body: { tasks: [gym, fixSomething] } }
      return { status: 404, body: { error: 'This chore is not on the list any more.' } }
    }

    const log = await screen.findByRole('button', { name: 'Log Dishes' })
    await user.click(log)

    expect(
      await findMessage('alert', 'Could not log Dishes. This chore is not on the list any more.'),
    ).toBeInTheDocument()
    await waitFor(() => expect(log).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Close the message' }))
    expect(screen.queryByText(/Could not log Dishes/)).not.toBeInTheDocument()
  })

  it('sends the same id when the answer got lost and the person taps again', async () => {
    const { routes, fetchMock, user } = setUp()
    const url = '/api/tasks/10/complete'
    const clock = fakeClock()
    routes[`POST ${url}`] = () => {
      throw new TypeError('Failed to fetch')
    }
    const log = await screen.findByRole('button', { name: 'Log Dishes' })
    await user.click(log)
    await findMessage('alert', 'Not logged')

    routes[`POST ${url}`] = completionFor(dishes, 4)
    await user.click(log)
    await findMessage('status', 'Logged Dishes')
    // A log on purpose is a new one.
    clock.pass(1000)
    await user.click(log)

    const [first, retry, next] = sentIds(fetchMock, url)
    expect(first).toBeTruthy()
    expect(retry).toBe(first)
    expect(next).not.toBe(first)
  })

  it('tells a log that failed after the person went to another page', async () => {
    const { routes, user } = setUp()
    let answer
    routes['POST /api/tasks/10/complete'] = () => new Promise((resolve) => (answer = resolve))

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))
    await user.click(screen.getByRole('link', { name: 'History' }))
    await screen.findByRole('heading', { level: 1, name: 'History' })
    answer({ status: 503, body: { error: 'The database is down.' } })

    expect(
      await findMessage('alert', 'Could not log Dishes. The database is down.'),
    ).toBeInTheDocument()
  })
})

describe('the name of a chore', () => {
  it('opens the page of the chore under the Chores tab, logs nothing, and the arrow there comes back', async () => {
    const stats = {
      chore: { id: 11, name: 'Gym', isActive: true, category: null },
      period: 'all',
      since: null,
      until: null,
      timeZone: 'Europe/Oslo',
      times: 0,
      people: [],
      options: [],
      days: [{ day: '2026-12-18', people: [] }],
    }
    const { fetchMock, user } = setUp({
      routes: {
        'GET /api/stats/chores/11?period=all': { body: stats },
        'GET /api/tasks/11/completions?period=all': { body: { completions: [], next: null } },
        'GET /api/tasks/11/completions?period=day': { body: { completions: [], next: null } },
      },
    })
    await user.type(await openSearch(user), 'gym')

    await user.click(screen.getByRole('link', { name: 'Gym 4–6 pts' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Gym' })).toBeInTheDocument()
    // The Chores tab stays open: the page is under it.
    const bar = within(screen.getByRole('navigation', { name: 'Main' }))
    expect(bar.getByRole('link', { name: 'Chores' })).toHaveAttribute('aria-current', 'page')
    expect(bar.getByRole('link', { name: 'History' })).not.toHaveAttribute('aria-current')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toHaveLength(0)

    await user.click(screen.getByRole('link', { name: 'Back to Chores' }))
    // The page is as it was left, the search too.
    expect(await screen.findByRole('searchbox', { name: 'Search chores' })).toHaveValue('gym')
    expect(screen.queryByRole('button', { name: 'Log Dishes' })).not.toBeInTheDocument()
  })
})

// Three options: no "Recent" and no search in the sheet.
const lift = {
  id: 16,
  name: 'Lift',
  basePoints: 0,
  priority: 'low',
  hasOptions: true,
  requiresComment: false,
  membersAddOptions: false,
  category: null,
  options: [
    { id: 30, label: 'Push', points: 4, isActive: true },
    { id: 31, label: 'Pull', points: 4, isActive: true },
    { id: 32, label: 'Legs', points: 4, isActive: true },
  ],
}

const walk = { ...dishes, id: 17, name: 'Walk', basePoints: 0, category: null }

describe('chores with few options, and chores that are just counted', () => {
  it('shows one Log button for a chore with few options too, and no option buttons', async () => {
    const { routes, fetchMock, user } = setUp({ tasks: [lift] })
    routes['POST /api/tasks/16/complete'] = completionFor(lift, 4, { option: lift.options[1] })

    const logLift = await screen.findByRole('button', { name: 'Log Lift' })
    expect(logLift).toHaveAttribute('aria-haspopup', 'dialog')
    expect(screen.queryByRole('button', { name: /^Log Lift:/ })).not.toBeInTheDocument()

    const sheet = await openSheet(user, 'Lift')
    // All are worth the same: the points show once, not on each name.
    expect(within(sheet).getByText('4 pts. Pick one.', { selector: 'p' })).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Pull' }))

    expect(await findMessage('status', 'Logged Lift: Pull, +4 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/16/complete')).toEqual([
      { quantity: 1, selectedOptionId: 31 },
    ])
  })

  it('shows a chore worth no points as "Just counted", and its log without points', async () => {
    const { routes, user } = setUp({ tasks: [walk] })
    routes['POST /api/tasks/17/complete'] = completionFor(walk, 0)

    const row = await screen.findByRole('button', { name: 'Log Walk' })
    expect(row).toHaveAccessibleDescription('Just counted')
    await user.click(row)

    expect(await findMessage('status', 'Logged Walk.')).toBeInTheDocument()
  })
})

describe('search', () => {
  it('opens behind its icon with the focus in the field, and a second tap closes and clears it', async () => {
    const { user } = setUp()
    await screen.findByRole('button', { name: 'Log Gym' })
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()

    const search = await openSearch(user)
    expect(search).toHaveFocus()
    await user.type(search, 'dish')
    expect(screen.queryByRole('button', { name: 'Log Gym' })).not.toBeInTheDocument()

    // The same button, in the same spot, is now the cross.
    await user.click(screen.getByRole('button', { name: 'Close search' }))
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Search chores' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Log Gym' })).toBeInTheDocument()

    expect(await openSearch(user)).toHaveValue('')
  })

  it('on a phone, takes the room of the points, and Enter closes the keyboard', async () => {
    const { user } = setUp()
    await screen.findByRole('region', { name: 'Points of everyone' })

    const search = await openSearch(user)
    await user.type(search, 'dish')
    expect(screen.queryByRole('region', { name: 'Points of everyone' })).not.toBeInTheDocument()

    // The keyboard of a phone is open as long as the field has the focus.
    await user.keyboard('{Enter}')
    expect(search).not.toHaveFocus()
    expect(search).toHaveValue('dish')
    expect(screen.getByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Close search' }))
    expect(screen.getByRole('region', { name: 'Points of everyone' })).toBeInTheDocument()
  })

  it('looks in all chores, says so, and a pick closes it', async () => {
    const { user } = setUp()
    await show(user, 'Kitchen')

    await user.type(await openSearch(user), 'gym')
    expect(await picked()).toHaveAccessibleName('All')
    expect(screen.getByRole('button', { name: 'Log Gym' })).toBeInTheDocument()
    // The cross goes back to what showed before.
    await user.click(screen.getByRole('button', { name: 'Close search' }))
    expect(await picked()).toHaveAccessibleName('Kitchen')

    await user.type(await openSearch(user), 'gym')
    await show(user, 'Kitchen')
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    expect(await picked()).toHaveAccessibleName('Kitchen')
    expect(screen.getByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log Gym' })).not.toBeInTheDocument()
  })

  it('finds chores by their name or the name of an option', async () => {
    const { user } = setUp()
    const search = await openSearch(user)

    await user.type(search, 'CORE')
    expect(screen.getByRole('button', { name: 'Log Gym' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log Dishes' })).not.toBeInTheDocument()

    await user.clear(search)
    await user.type(search, ' dish')
    expect(screen.getByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log Gym' })).not.toBeInTheDocument()
  })

  it('says when no chore matches, and hides the usual chores while it searches', async () => {
    const usual = [usualLog(1, dishes, alpInFlat), usualLog(2, dishes, alpInFlat)]
    const { user } = setUp({ monthLogs: usual })
    expect(await screen.findByRole('heading', { name: 'Usual at home' })).toBeInTheDocument()

    await user.type(await openSearch(user), 'dish')
    expect(screen.queryByRole('heading', { name: 'Usual at home' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Log Dishes' })).toHaveLength(1)

    await user.type(screen.getByRole('searchbox', { name: 'Search chores' }), 'washer')
    expect(screen.getByText(/^No chores match\./)).toBeInTheDocument()
  })

  it('shows what is close over the way to add a new one, and only that after a log', async () => {
    const { routes, user } = setUp({ user: { ...alpInFlat, role: 'admin' } })
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    await user.type(await openSearch(user), 'fancy dishes')

    expect(screen.getByRole('heading', { name: 'Close to that' })).toBeInTheDocument()
    expect(screen.queryByText(/No chores match/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log Gym' })).not.toBeInTheDocument()
    const log = screen.getByRole('button', { name: 'Log Dishes' })
    const add = screen.getByRole('button', { name: 'Add "fancy dishes"' })
    expect(log.compareDocumentPosition(add)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)

    await user.click(log)
    await findMessage('status', 'Logged Dishes, +4 pts')
    expect(screen.queryByRole('button', { name: /^Add "/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show all chores' })).toBeInTheDocument()
  })

  it('tells a member whom to ask, under what is close', async () => {
    const { user } = setUp()
    await user.type(await openSearch(user), 'fancy dishes')

    expect(screen.getByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
    expect(screen.getByText('Ask an admin to add it.')).toBeInTheDocument()
  })

  it('finds all chores of a category by its name', async () => {
    const { user } = setUp()

    await user.type(await openSearch(user), 'kitch')

    expect(screen.getByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log Fix something' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log Gym' })).not.toBeInTheDocument()
  })

  it('tells a member by name who can add a chore that is not there', async () => {
    const members = [
      { id: 2, username: 'Mia', role: 'owner', points: 0 },
      { id: 1, username: 'Alp', role: 'member', points: 0 },
      { id: 3, username: 'Leo', role: 'admin', points: 0 },
    ]
    const { user } = setUp({
      routes: { 'GET /api/group/points?period=month': { body: { members } } },
    })

    await user.type(await openSearch(user), 'litter')

    expect(screen.getByText('No chores match. Ask Mia or Leo to add it.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Add/ })).not.toBeInTheDocument()
  })

  it('lets an admin add a chore that is not there, with the searched name', async () => {
    const { routes, fetchMock, user } = setUp({
      user: { ...alpInFlat, role: 'admin' },
      routes: { 'GET /api/categories': { body: { categories: [kitchen] } } },
    })
    const litter = { ...dishes, id: 20, name: 'litter', basePoints: 3 }
    routes['POST /api/tasks'] = { status: 201, body: { task: litter } }

    await user.type(await openSearch(user), ' litter ')
    await user.click(screen.getByRole('button', { name: 'Add "litter"' }))
    const sheet = screen.getByRole('dialog', { name: 'Add a chore' })
    expect(await within(sheet).findByLabelText('Name')).toHaveValue('litter')
    await user.type(within(sheet).getByLabelText('Points'), '3')
    routes['GET /api/tasks'] = { body: { tasks: [gym, dishes, litter] } }
    await user.click(within(sheet).getByRole('button', { name: 'Add chore' }))

    expect(await findMessage('status', 'Added litter.')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Log litter' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    // The search is over: the whole list shows, with the new chore in view.
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('link', { name: /^litter/ })).toHaveFocus())
    expect(sentBodies(fetchMock, 'POST', '/api/tasks')).toEqual([
      {
        name: 'litter',
        categoryId: null,
        priority: 'low',
        requiresComment: false,
        basePoints: 3,
        hasOptions: false,
      },
    ])
  })
})

describe('"Add a chore" at the end of the list', () => {
  const admin = { ...alpInFlat, role: 'admin' }
  const bathroom = { id: 2, name: 'Bathroom' }
  const shower = { ...dishes, id: 21, name: 'Shower', category: bathroom }
  const addButton = () => screen.queryByRole('button', { name: 'Add a chore' })

  function setUpAdmin(tasks) {
    return setUp({
      user: admin,
      tasks,
      routes: { 'GET /api/categories': { body: { categories: [bathroom, kitchen] } } },
    })
  }

  it('is the last thing in the list for an admin, and its chore comes into view', async () => {
    const { routes, fetchMock, user } = setUpAdmin()
    const feed = { ...dishes, id: 20, name: 'Feed the dog', category: null }
    routes['POST /api/tasks'] = { status: 201, body: { task: feed } }
    await screen.findByRole('button', { name: 'Log Gym' })
    expect(within(screen.getByRole('main')).getAllByRole('button').at(-1)).toBe(addButton())

    await user.click(addButton())
    const sheet = screen.getByRole('dialog', { name: 'Add a chore' })
    await user.type(await within(sheet).findByLabelText('Name'), 'Feed the dog')
    await user.type(within(sheet).getByLabelText('Points'), '2')
    routes['GET /api/tasks'] = { body: { tasks: [gym, dishes, fixSomething, feed] } }
    await user.click(within(sheet).getByRole('button', { name: 'Add chore' }))

    expect(await findMessage('status', 'Added Feed the dog.')).toBeInTheDocument()
    const row = await screen.findByRole('link', { name: /^Feed the dog/ })
    await waitFor(() => expect(row).toHaveFocus())
    expect(sentBodies(fetchMock, 'POST', '/api/tasks')).toMatchObject([{ categoryId: null }])
    // Still the list to log from, not edit mode.
    expect(screen.getByRole('button', { name: 'Log Feed the dog' })).toBeInTheDocument()
  })

  it('starts with the category that shows, and shows all when the chore got another one', async () => {
    const { routes, user } = setUpAdmin([shower, dishes])
    const mirror = { ...shower, id: 22, name: 'Mirror' }
    routes['POST /api/tasks'] = { status: 201, body: { task: mirror } }
    await show(user, 'Kitchen')

    await user.click(addButton())
    const sheet = screen.getByRole('dialog', { name: 'Add a chore' })
    expect(await within(sheet).findByLabelText('Where is it done?')).toHaveValue('group 1')
    await user.selectOptions(within(sheet).getByLabelText('Where is it done?'), 'Bathroom')
    await user.type(within(sheet).getByLabelText('Name'), 'Mirror')
    await user.type(within(sheet).getByLabelText('Points'), '1')
    routes['GET /api/tasks'] = { body: { tasks: [mirror, shower, dishes] } }
    await user.click(within(sheet).getByRole('button', { name: 'Add chore' }))

    const row = await screen.findByRole('link', { name: /^Mirror/ })
    await waitFor(() => expect(row).toHaveFocus())
    expect(await picked()).toHaveAccessibleName('All')
  })

  it('opens the form at once, and the picked category is there when they have loaded', async () => {
    const { routes, fetchMock, user } = setUpAdmin([shower, dishes])
    let answer
    routes['GET /api/categories'] = () => new Promise((resolve) => (answer = resolve))
    routes['POST /api/tasks'] = { status: 201, body: { task: { ...dishes, id: 23 } } }
    await show(user, 'Kitchen')

    await user.click(addButton())
    const sheet = within(screen.getByRole('dialog', { name: 'Add a chore' }))
    await user.type(sheet.getByLabelText('Name'), 'Mop')
    await act(async () => answer({ body: { categories: [bathroom, kitchen] } }))

    expect(sheet.getByLabelText('Name')).toHaveValue('Mop')
    expect(sheet.getByLabelText('Where is it done?')).toHaveValue('group 1')
    await user.type(sheet.getByLabelText('Points'), '1')
    await user.click(sheet.getByRole('button', { name: 'Add chore' }))
    await findMessage('status', 'Added')
    expect(sentBodies(fetchMock, 'POST', '/api/tasks')).toMatchObject([{ categoryId: 1 }])
  })

  it('is not there for a member, in a search, or over the oldest chores', async () => {
    const { user } = setUp()
    await screen.findByRole('button', { name: 'Log Gym' })
    expect(addButton()).not.toBeInTheDocument()
    cleanup()

    const { user: adminUser } = setUpAdmin()
    expect(await screen.findByRole('button', { name: 'Add a chore' })).toBeInTheDocument()
    await show(adminUser, 'Not done in a while')
    expect(addButton()).not.toBeInTheDocument()
    await adminUser.type(await openSearch(user), 'dish')
    expect(addButton()).not.toBeInTheDocument()
  })
})

describe('the search after a log', () => {
  it('is empty again, the found chores stay, and one tap shows all of them', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    const search = await openSearch(user)

    await user.type(search, 'dish')
    await user.click(screen.getByRole('button', { name: 'Log Dishes' }))

    await waitFor(() => expect(search).toHaveValue(''))
    expect(screen.getByRole('button', { name: 'Undo Dishes' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log Gym' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show all chores' }))
    expect(screen.getByRole('button', { name: 'Log Gym' })).toBeInTheDocument()
    expect(search).toHaveFocus()
  })

  it('keeps the next search that the person typed while the log ran', async () => {
    const { routes, user } = setUp()
    let answer
    routes['POST /api/tasks/10/complete'] = () => new Promise((resolve) => (answer = resolve))
    const search = await openSearch(user)

    await user.type(search, 'dish')
    await user.click(screen.getByRole('button', { name: 'Log Dishes' }))
    await user.clear(search)
    await user.type(search, 'gym')
    answer(completionFor(dishes, 4))

    await findMessage('status', 'Logged Dishes')
    expect(search).toHaveValue('gym')
  })
})

describe('who did it today', () => {
  const you = { id: 1, username: 'Alp' }

  // Only the clock and the timers of the page are fake. It is 18 December.
  function fakeTimeInOslo(time) {
    vi.useFakeTimers({
      now: new Date(`2026-12-18T${time}:00+01:00`),
      toFake: ['Date', 'setInterval', 'clearInterval'],
    })
  }
  afterEach(() => vi.useRealTimers())

  it('shows the last person of today, when, and how often, and nothing of an earlier day', async () => {
    fakeTimeInOslo('20:00')
    // 18:16 in Oslo.
    const evening = { lastLoggedAt: '2026-12-18T17:16:00.000Z' }
    setUp({
      tasks: [
        { ...dishes, ...evening, lastLoggedBy: mia, peopleToday: [{ ...mia, times: 1 }] },
        {
          ...dishes,
          ...evening,
          id: 13,
          name: 'Feed the dog',
          lastLoggedBy: you,
          peopleToday: [{ ...you, times: 2 }],
        },
        // 23:59 the evening before.
        {
          ...fixSomething,
          lastLoggedAt: '2026-12-17T22:59:00.000Z',
          lastLoggedBy: mia,
          peopleToday: [],
        },
        { ...gym, lastLoggedAt: null, lastLoggedBy: null, peopleToday: [] },
      ],
    })

    const row = await screen.findByRole('button', { name: 'Log Dishes' })
    expect(row).toHaveAccessibleDescription(/^4 pts ?, done today by Mia, (18:16|6:16\sPM)$/)
    expect(screen.getByRole('link', { name: /^Dishes/ })).toHaveTextContent(
      /Mia, (18:16|6:16\sPM)$/,
    )
    const dogRow = screen.getByRole('button', { name: 'Log Feed the dog' })
    expect(dogRow).toHaveAccessibleDescription(/^4 pts ?, done 2 times today: You 2×$/)
    expect(screen.getByRole('button', { name: 'Log Fix something' })).toHaveAccessibleDescription(
      '15 pts',
    )
    expect(screen.getByRole('button', { name: 'Log Gym' })).toHaveAccessibleDescription('4–6 pts')
  })

  it('keeps the points and says who did how many when more than one person did it, you first', async () => {
    fakeTimeInOslo('20:00')
    const peopleToday = [
      { ...mia, times: 2 },
      { ...you, times: 1 },
    ]
    const evening = { lastLoggedAt: '2026-12-18T17:16:00.000Z', lastLoggedBy: you }
    setUp({ tasks: [{ ...dishes, ...evening, peopleToday }, fixSomething] })

    expect(await screen.findByRole('button', { name: 'Log Dishes' })).toHaveAccessibleDescription(
      /^4 pts ?, done 3 times today: You, Mia 2×$/,
    )
  })

  it('shows nothing of yesterday on a page that stays open past midnight', async () => {
    fakeTimeInOslo('23:50')
    const { fetchMock } = setUp({
      tasks: [
        {
          ...dishes,
          lastLoggedAt: '2026-12-18T22:40:00.000Z',
          lastLoggedBy: mia,
          peopleToday: [{ ...mia, times: 2 }],
        },
      ],
    })
    const row = await screen.findByRole('button', { name: 'Log Dishes' })
    expect(row).toHaveAccessibleDescription(/done 2 times today/)

    act(() => void vi.advanceTimersByTime(11 * 60 * 1000))

    expect(row).toHaveAccessibleDescription('4 pts')
    expect(sentBodies(fetchMock, 'GET', '/api/tasks')).toHaveLength(1)
  })

  it('follows a log, and a failed load of the list changes nothing', async () => {
    const { routes, user } = setUp({ tasks: [dishes, fixSomething] })
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    const row = await screen.findByRole('button', { name: 'Log Dishes' })

    routes['GET /api/tasks'] = { status: 503, body: { error: 'The database is down.' } }
    await user.click(row)
    await findMessage('status', 'Logged Dishes, +4 pts')
    expect(row).toBeInTheDocument()
    expect(row).toHaveAccessibleDescription('4 pts')

    const doneByYou = {
      lastLoggedAt: new Date().toISOString(),
      lastLoggedBy: you,
      peopleToday: [{ ...you, times: 1 }],
    }
    routes['GET /api/tasks'] = {
      body: { tasks: [{ ...dishes, ...doneByYou }, fixSomething] },
    }
    routes['DELETE /api/completions/99'] = { body: { message: 'Completion deleted.' } }
    const clock = fakeClock()
    clock.pass(1000)
    await user.click(screen.getByRole('button', { name: 'Undo Dishes' }))
    await waitFor(() => expect(row).toHaveAccessibleDescription(/done today by You,/))
  })
})

describe('the message after a log', () => {
  it('is only text, with no buttons in it', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))

    const message = await findMessage('status', 'Logged Dishes, +4 pts')
    expect(within(message.parentElement).queryAllByRole('button')).toEqual([])
  })

  it('says who did it on the same day too', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4, {
      sameDay: { people: [{ id: 2, username: 'Maya' }], completedAt: new Date().toISOString() },
    })

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))

    const message = await findMessage('status', 'Logged Dishes, +4 pts. Maya did it too, at')
    expect(message).toHaveTextContent(/Maya did it too, at \d{1,2}:\d{2}(\sPM|\sAM)?\.$/)
  })

  it.each([
    [['Maya', 'Jonas'], 'Maya and Jonas did it today too.'],
    [['Maya', 'Jonas', 'Linn'], 'Maya and 2 others did it today too.'],
    [['Kim', 'Kim'], 'Kim and Kim did it today too.'],
  ])('names two others, or says how many: %j', async (names, words) => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4, {
      sameDay: {
        people: names.map((username, index) => ({ id: index + 2, username })),
        completedAt: new Date().toISOString(),
      },
    })

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))

    expect(await findMessage('status', `Logged Dishes, +4 pts. ${words}`)).toBeInTheDocument()
  })

  it('says "already" for your own log of today', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4, {
      sameDay: {
        people: [],
        completedAt: new Date().toISOString(),
        myLastAt: new Date().toISOString(),
      },
    })

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))

    const message = await findMessage('status', 'Logged Dishes, +4 pts. You already did it at')
    expect(message).toHaveTextContent(/You already did it at \d{1,2}:\d{2}(\sPM|\sAM)?\.$/)
  })

  it('says your own log too when somebody else did it as well', async () => {
    const { routes, user } = setUp()
    const now = new Date().toISOString()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4, {
      sameDay: { people: [{ id: 2, username: 'Maya' }], completedAt: now, myLastAt: now },
    })

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))

    const message = await findMessage('status', 'Logged Dishes, +4 pts. You already did it at')
    expect(message).toHaveTextContent(/did it at \d[^,]*, and Maya at \d[^,]*\.$/)
  })

  it('says so for yourself on an earlier day', async () => {
    const { routes, user } = setUp()
    const yesterday = dayBefore(dayKey(new Date(), 'Europe/Oslo'))
    const noon = `${yesterday}T11:00:00.000Z`
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4, {
      completedAt: noon,
      sameDay: { people: [], completedAt: noon, myLastAt: noon },
    })

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))

    const words = 'Logged Dishes for yesterday, +4 pts. You already did it yesterday.'
    expect(await findMessage('status', words)).toBeInTheDocument()
    // Today is still to do, and the log can be taken back.
    expect(screen.getByRole('button', { name: 'Undo Dishes' })).toBeInTheDocument()
    const check = screen.getByRole('button', { name: 'Log Dishes' })
    expect(check).not.toHaveClass('button-check-done')
  })

  it('goes away by itself, and its status line stays on the page', async () => {
    const { routes } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    const logDishes = await screen.findByRole('button', { name: 'Log Dishes' })
    // The points note has a status line of its own, for "Loading…".
    const [status] = screen.getAllByRole('status').filter((line) => !line.closest('[aria-busy]'))
    expect(status).toBeEmptyDOMElement()

    vi.useFakeTimers()
    try {
      fireEvent.click(logDishes)
      await act(() => vi.advanceTimersByTimeAsync(1000))
      expect(status).toHaveTextContent('Logged Dishes, +4 pts')
      await act(() => vi.advanceTimersByTimeAsync(9000))
      expect(status).toBeEmptyDOMElement()
      expect(status).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('Undo after a log', () => {
  const deleted = { body: { message: 'Completion deleted.' } }

  const sweep = { ...dishes, id: 13, name: 'Sweep' }

  function logRow(name) {
    return screen.getByRole('button', { name: `Log ${name}` }).closest('li')
  }

  // Logs a chore, and returns the Undo in its row.
  async function logChore(user, name) {
    await user.click(await screen.findByRole('button', { name: `Log ${name}` }))
    return screen.findByRole('button', { name: `Undo ${name}` })
  }

  // jsdom runs no CSS animations: animationEnd stands in for the 8 seconds.
  function endCountdown(undo) {
    fireEvent.animationEnd(undo.querySelector('.countdown-ring'))
  }

  it('shows in the row that was logged, before "⋯", which still opens the form', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)

    const undo = await logChore(user, 'Dishes')

    expect(logRow('Dishes')).toContainElement(undo)
    expect(screen.getAllByRole('button', { name: /^Undo/ })).toEqual([undo])
    const more = screen.getByRole('button', { name: 'More for Dishes' })
    expect(undo.compareDocumentPosition(more)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    await user.click(more)
    expect(screen.getByRole('dialog', { name: 'Dishes' })).toBeInTheDocument()
  })

  it('shows the points on the check, which is filled as long as Undo is there', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    routes['DELETE /api/completions/99'] = deleted
    const check = await screen.findByRole('button', { name: 'Log Dishes' })
    expect(check).not.toHaveClass('button-check-done')

    const undo = await logChore(user, 'Dishes')
    expect(check).toHaveClass('button-check-done')
    expect(within(logRow('Dishes')).getByText('+4')).toBeInTheDocument()

    await user.click(undo)
    await waitFor(() => expect(check).not.toHaveClass('button-check-done'))
    expect(within(logRow('Dishes')).queryByText('+4')).not.toBeInTheDocument()
  })

  it('takes the log back, says so, loads the points again and brings "⋯" back', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    routes['DELETE /api/completions/99'] = deleted

    await user.click(await logChore(user, 'Dishes'))

    expect(await findMessage('status', /^Removed Dishes, -4 pts$/)).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/99')).toHaveLength(1)
    expect(pointsLoadCount(fetchMock)).toBe(3)
    expect(screen.queryByRole('button', { name: /^Undo/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More for Dishes' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log Dishes' })).toHaveFocus()
  })

  it('keeps two quick logs on different chores, each with its own Undo', async () => {
    const { routes, fetchMock, user } = setUp({ tasks: [dishes, sweep] })
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4, { id: 99 })
    routes['POST /api/tasks/13/complete'] = completionFor(sweep, 4, { id: 100 })
    routes['DELETE /api/completions/99'] = deleted

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))
    await user.click(screen.getByRole('button', { name: 'Log Sweep' }))

    const undoDishes = await screen.findByRole('button', { name: 'Undo Dishes' })
    const undoSweep = await screen.findByRole('button', { name: 'Undo Sweep' })
    expect(logRow('Dishes')).toContainElement(undoDishes)
    expect(logRow('Sweep')).toContainElement(undoSweep)
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toHaveLength(1)
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/13/complete')).toHaveLength(1)

    await user.click(undoDishes)
    expect(await findMessage('status', 'Removed Dishes')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Undo Sweep' })).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/100')).toHaveLength(0)
  })

  it('shows only in the row that was tapped, for one of the usual chores too', async () => {
    const usual = [usualLog(1, dishes, alpInFlat), usualLog(2, dishes, alpInFlat)]
    const { routes, user } = setUp({ monthLogs: usual })
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    await screen.findByRole('heading', { name: 'Usual at home' })

    const [usualDishes, kitchenDishes] = screen.getAllByRole('button', { name: 'Log Dishes' })
    await user.click(usualDishes)

    const undo = await screen.findByRole('button', { name: 'Undo Dishes' })
    expect(usualDishes.closest('li')).toContainElement(undo)
    expect(
      within(kitchenDishes.closest('li')).getByRole('button', { name: 'More for Dishes' }),
    ).toBeInTheDocument()
  })

  it('shows for a chore with no "⋯" too', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/11/complete'] = completionFor(gym, 4)
    routes['DELETE /api/completions/99'] = deleted

    const sheet = await openSheet(user, 'Gym')
    await user.click(within(sheet).getByRole('button', { name: 'Push, 4 pts' }))
    const undo = await screen.findByRole('button', { name: 'Undo Gym' })
    expect(logRow('Gym')).toContainElement(undo)
    await user.click(undo)

    expect(await findMessage('status', 'Removed Gym')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Undo/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log Gym' })).toHaveFocus()
  })

  it('goes away when its ring runs out, and the log stays', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)

    const undo = await logChore(user, 'Dishes')
    undo.focus()
    endCountdown(undo)

    expect(screen.queryByRole('button', { name: /^Undo/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More for Dishes' })).toBeInTheDocument()
    // Undo had the focus: it moves to the Log button of the row.
    expect(screen.getByRole('button', { name: 'Log Dishes' })).toHaveFocus()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/99')).toHaveLength(0)
  })

  it('leaves the focus where it is when the ring runs out somewhere else', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)

    const undo = await logChore(user, 'Dishes')
    const search = await openSearch(user)
    await user.click(search)
    endCountdown(undo)

    expect(search).toHaveFocus()
  })

  it('comes beside "⋯", which stays and keeps the focus', async () => {
    const { routes, user } = setUp()
    let answerLog
    routes['POST /api/tasks/10/complete'] = () =>
      new Promise((resolve) => {
        answerLog = resolve
      })

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))
    await user.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'More for Dishes' })).toHaveFocus()
    answerLog(completionFor(dishes, 4))

    expect(await screen.findByRole('button', { name: 'Undo Dishes' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More for Dishes' })).toHaveFocus()
  })

  it('shows the error in the row when it fails, and can be tried again', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    routes['DELETE /api/completions/99'] = {
      status: 503,
      body: { error: 'The database is not available.' },
    }

    const undo = await logChore(user, 'Dishes')
    const firstRing = undo.querySelector('.countdown-ring')
    await user.click(undo)

    const error = await findMessage('alert', 'The database is not available.')
    expect(logRow('Dishes')).toContainElement(error)
    expect(screen.getByRole('button', { name: 'Undo Dishes' })).toHaveFocus()
    // A new ring: there are 8 new seconds to try again.
    expect(undo.querySelector('.countdown-ring')).not.toBe(firstRing)

    routes['DELETE /api/completions/99'] = deleted
    await user.click(screen.getByRole('button', { name: 'Undo Dishes' }))
    expect(await findMessage('status', 'Removed Dishes')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/99')).toHaveLength(2)
    expect(error).toBeEmptyDOMElement()
  })

  it('a second log on the same chore starts a new countdown, for the new log', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4, { id: 99 })
    const undo = await logChore(user, 'Dishes')
    const firstRing = undo.querySelector('.countdown-ring')

    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4, { id: 100 })
    routes['DELETE /api/completions/100'] = deleted
    clock.pass(1000)
    await user.click(screen.getByRole('button', { name: 'Log Dishes' }))
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Undo Dishes' }).querySelector('.countdown-ring'),
      ).not.toBe(firstRing),
    )

    await user.click(screen.getByRole('button', { name: 'Undo Dishes' }))
    expect(await findMessage('status', 'Removed Dishes')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/100')).toHaveLength(1)
  })
})
