// The page of one chore through the whole app with a fake API: who did it
// last, the last 10 days, the shares and options in a period, and its logs.

import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'
import { houseWithFloors } from '../test/homes'
import { dayBefore, dayKey } from '../time/time'

const OSLO = 'Europe/Oslo'
const STATS = '/api/stats/chores/18?period=week'
const LOGS = '/api/tasks/18/completions'

// The last days in Oslo, today last: ['2026-12-17', '2026-12-18'].
function lastDayKeys(count) {
  const keys = [dayKey(new Date(), OSLO)]
  while (keys.length < count) {
    keys.unshift(dayBefore(keys[0]))
  }
  return keys
}

// A time on a day in Oslo some days ago: noon UTC, if no hour is given.
function daysAgo(days, hour = 12) {
  return `${lastDayKeys(days + 1)[0]}T${hour}:00:00.000Z`
}

function person(id, username, isMember, lastLoggedAt, times) {
  return { id, username, isMember, lastLoggedAt, times }
}

// Who picked a name, as the API says it. by({ 1: 2 }): the person with id 1, 2 times.
function by(timesOfPeople) {
  return Object.entries(timesOfPeople).map(([id, times]) => ({ id: Number(id), times }))
}

// This week: Mia 3, Alp 1, Sam 1, Leo never. Yesterday both Alp and Mia. Sam
// left the household: he did it 5 days ago. Ada left too, with no day here.
function dinnerStats(changes = {}) {
  const days = lastDayKeys(10).map((day) => ({ day, people: [] }))
  days[8].people = [
    { id: 1, times: 1 },
    { id: 2, times: 2 },
  ]
  days[4].people = [{ id: 7, times: 1 }]
  return {
    chore: { id: 18, name: 'Make dinner', isActive: true, category: { id: 5, name: 'Kitchen' } },
    period: 'week',
    since: '2026-12-13T23:00:00.000Z',
    until: null,
    timeZone: OSLO,
    times: 5,
    people: [
      person(1, 'Alp', true, daysAgo(1), 1),
      person(2, 'Mia', true, daysAgo(1, 13), 3),
      person(3, 'Leo', true, null, 0),
      person(7, 'Sam', false, daysAgo(5), 1),
      person(8, 'Ada', false, daysAgo(60), 0),
    ],
    options: [
      { id: 41, label: 'Tacos', times: 4, people: by({ 1: 1, 2: 3 }) },
      { id: 40, label: 'Pasta', times: 1, people: by({ 7: 1 }) },
    ],
    days,
    ...changes,
  }
}

function makeLog(id, user, changes = {}) {
  return {
    id,
    task: { id: 18, name: 'Make dinner', basePoints: 2, priority: 'medium' },
    option: { id: 41, label: 'Tacos', points: 2 },
    quantity: 1,
    comment: null,
    user,
    pointsEarned: 4,
    completedAt: daysAgo(1),
    createdAt: new Date().toISOString(),
    ...changes,
  }
}

// logs: the ones of this week. The API gives the ones of today for your own log.
function setUp({
  stats = dinnerStats(),
  logs = [],
  routes: extra = {},
  path = '/history/chores/18?period=week',
} = {}) {
  markLogin()
  const todayKey = lastDayKeys(1)[0]
  const ofToday = logs.filter((log) => dayKey(new Date(log.completedAt), OSLO) === todayKey)
  const routes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
    [`GET ${STATS}`]: { body: stats },
    [`GET ${LOGS}?period=week`]: { body: { completions: logs, next: null } },
    [`GET ${LOGS}?period=day`]: { body: { completions: ofToday, next: null } },
    ...extra,
  }
  const fetchMock = mockApi(routes)
  renderApp(path)
  return { routes, fetchMock, user: userEvent.setup() }
}

async function sectionOf(name) {
  return (await screen.findByRole('heading', { name })).closest('section')
}

function texts(list) {
  return within(list)
    .getAllByRole('listitem')
    .map((item) => item.textContent)
}

// What the eye sees in each row: the text without what is only for a screen reader.
function shown(list) {
  return within(list)
    .getAllByRole('listitem')
    .map((item) => {
      const copy = item.cloneNode(true)
      copy.querySelectorAll('.sr-only').forEach((part) => part.remove())
      return copy.textContent
    })
}

// What a screen reader says for each count.
function spokenCounts(list) {
  return [...list.querySelectorAll('.sr-only')].map((part) => part.textContent)
}

describe('the top of a chore page', () => {
  it('opens from its old address under /stats', async () => {
    setUp({ path: '/stats/chores/18?period=week' })

    expect(await screen.findByRole('link', { name: 'Back to History' })).toHaveAttribute(
      'href',
      '/history',
    )
    expect(await screen.findByRole('combobox', { name: 'Show history for' })).toHaveDisplayValue(
      'This week',
    )
  })

  it('has the name, the category, the History tab open and a way back', async () => {
    setUp()

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Make dinner' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Kitchen')).toBeInTheDocument()
    expect(screen.queryByText('Archived')).not.toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Make dinner - ChoreLog'))
    expect(screen.getByRole('link', { name: 'Back to History' })).toHaveAttribute(
      'href',
      '/history',
    )
    const bar = within(screen.getByRole('navigation', { name: 'Main' }))
    expect(bar.getByRole('link', { name: 'History' })).toHaveAttribute('aria-current', 'page')
  })

  it('marks an archived chore', async () => {
    const chore = { id: 18, name: 'Make dinner', isActive: false, category: null }
    setUp({ stats: dinnerStats({ chore }) })

    expect(await screen.findByText('Archived')).toBeInTheDocument()
  })

  it('says so when the chore is not there', async () => {
    setUp({ routes: { [`GET ${STATS}`]: { status: 404, body: { error: 'Chore not found.' } } } })

    expect(await findMessage('alert', 'Chore not found.')).toBeInTheDocument()
    // The arrow at the top, and a button in place of "Try again".
    const links = screen.getAllByRole('link', { name: 'Back to History' })
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/history', '/history'])
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })
})

describe('a chore in a home with rooms', () => {
  const vacuum = { id: 18, name: 'Vacuum', basePoints: 4, roomPoints: 1, priority: 'low' }
  const inHome = { ...vacuum, roomScope: 'home', roomKind: null, roomId: null, options: [] }
  const cleaning = { id: 6, name: 'Cleaning', picture: 'cleaning' }
  const stats = dinnerStats({ chore: { ...vacuum, isActive: true, category: cleaning } })
  const rooms = houseWithFloors.rooms
    .slice(0, 5)
    .filter(({ id }) => id !== 3)
    .map(({ id, name, floorId }) => ({
      id,
      name,
      floorName: ['Downstairs', 'Upstairs'][floorId - 1],
    }))
  const log = makeLog(
    1,
    { id: 1, username: 'Alp' },
    {
      task: inHome,
      option: null,
      rooms,
      isWholeHome: false,
      completedAt: new Date().toISOString(),
    },
  )
  const routes = {
    'GET /api/rooms': { body: houseWithFloors },
    'GET /api/tasks': { body: { tasks: [inHome] } },
  }

  it('says the same place as the list, not its old category', async () => {
    setUp({ stats, routes })

    expect(await screen.findByText('Whole home')).toBeInTheDocument()
    expect(screen.queryByText('Cleaning')).not.toBeInTheDocument()
  })

  it('says it for an archived one too, from its logs', async () => {
    const chore = { ...stats.chore, isActive: false }
    setUp({
      stats: { ...stats, chore },
      logs: [log],
      routes: { ...routes, 'GET /api/tasks': { body: { tasks: [] } } },
    })

    expect(await screen.findByText('Archived')).toBeInTheDocument()
    expect(screen.getByText('Whole home')).toBeInTheDocument()
  })

  it('names every room of a log, in your own of today too', async () => {
    setUp({ stats, logs: [log], routes })

    const all = 'Kitchen, Living room, Downstairs bathroom, Bedroom'
    expect(await screen.findByText(new RegExp(`^You logged it at .*: ${all}$`))).toBeInTheDocument()
    expect(within(await sectionOf('Logs')).getByRole('listitem')).toHaveTextContent(all)
  })
})

describe('an address with no valid id', () => {
  it('says that the chore was not found, with the way back and no "Try again"', async () => {
    const badId = { status: 400, body: { error: 'Invalid id.' } }
    markLogin()
    mockApi({
      'GET /api/auth/me': { body: { user: alpInFlat } },
      'GET /api/stats/chores/abc?period=all': badId,
      'GET /api/tasks/abc/completions?period=all': badId,
      'GET /api/tasks/abc/completions?period=day': badId,
    })
    renderApp('/chores/abc')

    expect(await findMessage('alert', 'This chore was not found.')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Back to Chores' })).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })
})

describe('your own log of today', () => {
  const alp = { id: 1, username: 'Alp' }
  const now = () => new Date().toISOString()
  const undo = () => screen.findByRole('button', { name: 'Undo Make dinner' })

  it('is on the page with Undo, and one tap takes it back', async () => {
    const mine = makeLog(77, alp, { completedAt: now(), quantity: 2 })
    const { routes, fetchMock, user } = setUp({ logs: [mine] })
    routes['DELETE /api/completions/77'] = { body: { message: 'Completion deleted.' } }

    const button = await undo()
    expect(screen.getByText(/^You logged Tacos 2× at \d/)).toBeInTheDocument()
    await user.click(button)

    expect(await findMessage('status', 'Removed Make dinner: Tacos')).toBeInTheDocument()
    expect(screen.queryByText(/^You logged/)).not.toBeInTheDocument()
    expect(within(await sectionOf('Logs')).queryByRole('listitem')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Make dinner' })).toHaveFocus()
    await waitFor(() => expect(sentBodies(fetchMock, 'GET', STATS)).toHaveLength(2))
  })

  it('takes your last one, under a newer log of someone else', async () => {
    const byMia = makeLog(79, { id: 2, username: 'Mia' }, { completedAt: now() })
    const last = makeLog(78, alp, { completedAt: now(), option: { id: 40, label: 'Pasta' } })
    const first = makeLog(77, alp, { completedAt: now() })
    const { routes, user } = setUp({ logs: [byMia, last, first] })
    routes['DELETE /api/completions/78'] = { body: { message: 'Completion deleted.' } }

    await undo()
    expect(screen.getByText(/^You logged Pasta at/)).toBeInTheDocument()
    await user.click(await undo())

    expect(await screen.findByText(/^You logged Tacos at/)).toBeInTheDocument()
  })

  it('is not there for a log of an earlier day, or of someone else', async () => {
    const byMia = makeLog(78, { id: 2, username: 'Mia' }, { completedAt: now() })
    setUp({ logs: [byMia, makeLog(77, alp)] })

    await sectionOf('Logs')
    expect(screen.queryByRole('button', { name: /^Undo/ })).not.toBeInTheDocument()
  })

  it('goes away with the reason when it is gone already', async () => {
    const { routes, user } = setUp({ logs: [makeLog(77, alp, { completedAt: now() })] })
    routes['DELETE /api/completions/77'] = {
      status: 404,
      body: { error: 'This log is gone already.' },
    }
    await user.click(await undo())

    expect(await findMessage('status', 'This log is gone already.')).toBeInTheDocument()
    expect(screen.queryByText(/^You logged/)).not.toBeInTheDocument()
  })

  it('shows the error when Undo fails, and can be tried again', async () => {
    const { routes, user } = setUp({ logs: [makeLog(77, alp, { completedAt: now() })] })
    routes['DELETE /api/completions/77'] = { status: 503, body: { error: 'Try again later.' } }
    await user.click(await undo())
    expect(await findMessage('alert', 'Try again later.')).toBeInTheDocument()

    routes['DELETE /api/completions/77'] = { body: { message: 'Completion deleted.' } }
    await user.click(await undo())
    expect(await findMessage('status', 'Removed Make dinner: Tacos')).toBeInTheDocument()
  })
})

describe('last done', () => {
  it('lists each person, newest first, and who never did it', async () => {
    setUp()

    const [people] = within(await sectionOf('Last done')).getAllByRole('list')
    // Sam left, but has a square below. Ada has none, so she is not here.
    // The letters of the mark come first.
    expect(texts(people)).toEqual([
      'MMiayesterday',
      'AAlp (you)yesterday',
      'SSam5 days ago',
      'LLeonever',
    ])
  })

  it('shows the last 10 days with a square per person, and says them in words', async () => {
    setUp()

    const [, days] = within(await sectionOf('Last done')).getAllByRole('list')
    const items = within(days).getAllByRole('listitem')
    expect(items).toHaveLength(10)
    const spoken = items.map((item) => item.querySelector('.sr-only').textContent)
    expect(spoken[8]).toMatch(/: Alp 1 time, Mia 2 times$/)
    expect(spoken[4]).toMatch(/: Sam 1 time$/)
    expect(spoken[9]).toMatch(/: not done$/)
    // Two people on one day: two squares, each with a letter, over the date.
    const yesterday = Number(lastDayKeys(2)[0].slice(-2))
    expect(items[8].textContent).toBe(`${spoken[8]}AM${yesterday}`)
  })
})

describe('how often', () => {
  it('shows the share of each person, and what it was with who did it, most first', async () => {
    setUp()

    const section = await sectionOf('How often')
    expect(within(section).getByText(/^Since Monday.*14.* Done 5 times\.$/)).toBeInTheDocument()
    // Counts as "3×", like everywhere, and in words for a screen reader.
    expect(shown(within(section).getByRole('list', { name: 'Who did it' }))).toEqual([
      'MMia3×, 60%',
      'AAlp (you)1×, 20%',
      'SSam1×, 20%',
    ])
    expect(spokenCounts(within(section).getByRole('list', { name: 'Who did it' }))).toEqual([
      '3 times',
      '1 time',
      '1 time',
    ])
    expect(shown(within(section).getByRole('list', { name: 'What it was' }))).toEqual([
      // Sam did all of the pasta: his name says it, with no second number.
      'Tacos4×Mia 3Alp (you) 1',
      'Pasta1×Sam',
    ])
    expect(within(section).queryByText(/\d times,/)).not.toBeInTheDocument()
    expect(within(section).queryByRole('button', { name: /^Show all/ })).not.toBeInTheDocument()
  })

  it('counts the logs without a pick as "Not named", after the named ones', async () => {
    // 8 logs, 5 of them with a name: of the other 3, 2 are of Alp and 1 is of Sam.
    const people = [
      person(1, 'Alp', true, daysAgo(1), 3),
      person(2, 'Mia', true, daysAgo(1), 3),
      person(7, 'Sam', false, daysAgo(5), 2),
    ]
    setUp({ stats: dinnerStats({ times: 8, people }) })

    expect(shown(await screen.findByRole('list', { name: 'What it was' }))).toEqual([
      'Tacos4×Mia 3Alp (you) 1',
      'Pasta1×Sam',
      'Not named3×Alp (you) 2Sam 1',
    ])
  })

  it('does not say who did each name when one person did it all', async () => {
    const people = [
      person(1, 'Alp', true, daysAgo(1), 5),
      person(2, 'Mia', true, daysAgo(60), 0),
      person(7, 'Sam', false, daysAgo(60), 0),
    ]
    const options = [{ id: 41, label: 'Tacos', times: 4, people: by({ 1: 4 }) }]
    setUp({ stats: dinnerStats({ people, options }) })

    expect(shown(await screen.findByRole('list', { name: 'What it was' }))).toEqual([
      'Tacos4×',
      'Not named1×',
    ])
  })

  it('shows a kind as one line, and a tap shows its dishes', async () => {
    const names = [
      { id: 50, label: 'Carbonara', times: 2, people: by({ 1: 1, 2: 1 }) },
      { id: 51, label: 'Lasagne', times: 1, people: by({ 2: 1 }) },
    ]
    const options = [
      { id: 40, label: 'Pasta', times: 4, people: by({ 1: 1, 2: 3 }), names },
      { id: 41, label: 'Takeaway', times: 1, people: by({ 7: 1 }) },
    ]
    const { user } = setUp({ stats: dinnerStats({ options }) })

    const list = await screen.findByRole('list', { name: 'What it was' })
    expect(within(list).queryByText('Carbonara')).not.toBeVisible()
    expect(within(list).queryByRole('button', { name: /Takeaway/ })).not.toBeInTheDocument()
    const pasta = within(list).getByRole('button', {
      name: /^Pasta 4 times: ?Mia 3, ?Alp ?\(you\) 1$/,
    })
    await user.click(pasta)

    // 4 logs: 2 and 1 with a dish, so 1 without. As often: by name, Alp before Mia.
    expect(shown(within(list).getByRole('list', { name: 'Pasta' }))).toEqual([
      'Carbonara2×Alp (you) 1Mia 1',
      'Lasagne1×Mia',
      'No dish named1×Mia',
    ])
    await user.click(pasta)
    expect(within(list).queryByText('Carbonara')).not.toBeVisible()
  })

  it('shows the dish at once when a kind has only one, with the day it was logged last', async () => {
    const yesterday = daysAgo(1)
    const stew = {
      id: 50,
      label: 'Lentil stew',
      times: 4,
      people: by({ 1: 4 }),
      lastLoggedAt: yesterday,
    }
    const options = [
      { id: 40, label: 'Curry and stew', times: 4, people: by({ 1: 4 }), names: [stew] },
      { id: 41, label: 'Takeaway', times: 1, people: by({ 7: 1 }), lastLoggedAt: null },
    ]
    setUp({ stats: dinnerStats({ options }) })

    const list = await screen.findByRole('list', { name: 'What it was' })
    expect(shown(list)).toEqual(['Lentil stew yesterday4×Alp (you)', 'Takeaway1×Sam'])
    expect(within(list).queryByRole('button')).not.toBeInTheDocument()
  })

  it('says when a kind with dishes was logged last', async () => {
    const names = [{ id: 50, label: 'Carbonara', times: 2, people: by({ 2: 2 }) }]
    const kind = { id: 40, label: 'Pasta', times: 3, people: by({ 2: 3 }), names }
    setUp({ stats: dinnerStats({ options: [{ ...kind, lastLoggedAt: daysAgo(1) }] }) })

    const list = await screen.findByRole('list', { name: 'What it was' })
    expect(within(list).getByRole('button')).toHaveTextContent(/^Pasta , last yesterday/)
  })

  it('says it once for a kind that one person made', async () => {
    const names = [{ id: 50, label: 'Carbonara', times: 2, people: by({ 2: 2 }) }]
    const options = [{ id: 40, label: 'Pasta', times: 3, people: by({ 2: 3 }), names }]
    const { user } = setUp({ stats: dinnerStats({ options }) })

    const list = await screen.findByRole('list', { name: 'What it was' })
    await user.click(within(list).getByRole('button', { name: /^Pasta 3 times: ?Mia$/ }))

    expect(shown(within(list).getByRole('list', { name: 'Pasta' }))).toEqual([
      'Carbonara2×',
      'No dish named1×',
    ])
  })

  it('shows 5 of 45 options first, then all', async () => {
    const options = Array.from({ length: 45 }, (_, index) => ({
      id: index + 1,
      label: `Dish ${index + 1}`,
      times: 45 - index,
      people: by({ 2: 45 - index }),
    }))
    // Each log has a name: 45 + 44 + ... + 1 = 1035.
    const { user } = setUp({ stats: dinnerStats({ options, times: 1035 }) })

    const list = await screen.findByRole('list', { name: 'What it was' })
    expect(texts(list)).toHaveLength(5)
    await user.click(screen.getByRole('button', { name: 'Show all 45' }))
    expect(texts(list)).toHaveLength(45)
    await user.click(screen.getByRole('button', { name: 'Show fewer' }))
    expect(texts(list)).toHaveLength(5)
  })

  it('keeps the page and the periods when another period does not load', async () => {
    const failed = { status: 500, body: { error: 'The numbers did not load.' } }
    const { routes, user } = setUp({
      routes: {
        'GET /api/stats/chores/18?period=month': failed,
        [`GET ${LOGS}?period=month`]: { body: { completions: [], next: null } },
      },
    })

    const period = await screen.findByRole('combobox', { name: 'Show history for' })
    await user.selectOptions(period, 'month')
    await findMessage('alert', 'The numbers did not load.')
    // Nothing of the old period stands under the new one.
    expect(screen.queryByText(/Done 5 times/)).not.toBeInTheDocument()
    expect(await screen.findByText('Nothing logged yet this month.')).toBeInTheDocument()
    expect(await sectionOf('Last done')).toBeInTheDocument()
    expect(period).toBeInTheDocument()

    routes['GET /api/stats/chores/18?period=month'] = {
      body: dinnerStats({ period: 'month', times: 4 }),
    }
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText(/Done 4 times/)).toBeInTheDocument()
  })

  it('loads another period from the list', async () => {
    const all = dinnerStats({
      period: 'all',
      since: null,
      times: 1,
      people: [person(1, 'Alp', true, daysAgo(41), 1), person(2, 'Mia', true, null, 0)],
      options: [],
      days: lastDayKeys(10).map((day) => ({ day, people: [] })),
    })
    const mine = { id: 1, username: 'Alp' }
    const { user } = setUp({
      logs: [makeLog(2, mine, { completedAt: new Date().toISOString() })],
      routes: {
        'GET /api/stats/chores/18?period=all': { body: all },
        [`GET ${LOGS}?period=all`]: {
          body: {
            completions: [
              makeLog(1, mine, { completedAt: daysAgo(41), option: { id: 40, label: 'Pasta' } }),
            ],
            next: null,
          },
        },
      },
    })

    const period = await screen.findByRole('combobox', { name: 'Show history for' })
    expect(period).toHaveDisplayValue('This week')
    expect(
      within(period)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([
      'All time',
      'This year',
      'This month',
      'Last month',
      'This week',
      'Last week',
      'Today',
      'Pick dates',
    ])
    await user.selectOptions(period, 'All time')

    // "All time" says it: only the count is under it.
    expect(await screen.findByText('Done 1 time.')).toBeInTheDocument()
    expect(shown(screen.getByRole('list', { name: 'Who did it' }))).toEqual(['AAlp (you)1×, 100%'])
    expect(screen.queryByRole('heading', { name: 'What it was' })).not.toBeInTheDocument()

    // The logs under it are of the same period, and your log of today stays at the top.
    const section = await sectionOf('Logs')
    await waitFor(() => expect(within(section).getByRole('listitem')).toHaveTextContent('Pasta'))
    expect(screen.getByText(/^You logged Tacos at/)).toBeInTheDocument()
  })

  it.each(['2026-02-30', '2026-13-01'])(
    'shows the last 7 days for %s in the address: that day does not exist',
    async (day) => {
      const week = `period=range&from=${lastDayKeys(7)[0]}&to=${lastDayKeys(1)[0]}`
      setUp({
        path: `/history/chores/18?period=range&from=${day}&to=2026-12-20`,
        routes: {
          [`GET /api/stats/chores/18?${week}`]: { body: dinnerStats({ period: 'range' }) },
          [`GET ${LOGS}?${week}`]: { body: { completions: [], next: null } },
        },
      })

      expect(await screen.findByRole('heading', { name: 'How often' })).toBeInTheDocument()
      expect(screen.getByLabelText('First day')).toHaveValue(lastDayKeys(7)[0])
    },
  )

  // lastLoggedAt: Alp's last time, or null when nobody ever did it.
  function emptyWeek(lastLoggedAt) {
    return dinnerStats({
      times: 0,
      people: [person(1, 'Alp', true, lastLoggedAt, 0), person(2, 'Mia', true, null, 0)],
      options: [],
      days: lastDayKeys(10).map((day) => ({ day, people: [] })),
    })
  }

  it('says so when nothing was logged in the period', async () => {
    setUp({ stats: emptyWeek(daysAgo(40)) })

    const section = await sectionOf('Logs')
    expect(within(section).getByText('Nothing logged yet this week.')).toBeInTheDocument()
    expect(screen.getAllByText(/^Nothing logged/)).toHaveLength(1)
  })

  it('says once that a chore was never logged, with no period to pick', async () => {
    setUp({ stats: emptyWeek(null) })

    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
    expect(screen.getAllByText(/^Nothing logged/)).toHaveLength(1)
    expect(screen.queryByRole('heading', { name: 'How often' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.getAllByText('never')).toHaveLength(2)
  })
})

describe('the logs of the chore', () => {
  it('shows the day, person, option, amount, points and note, without the chore name', async () => {
    const mia = { id: 2, username: 'Mia' }
    const log = makeLog(1, mia, { quantity: 3, pointsEarned: 12, comment: 'With salsa' })
    setUp({ logs: [log] })

    const section = await sectionOf('Logs')
    expect(
      await within(section).findByRole('heading', { level: 3, name: 'Yesterday' }),
    ).toBeInTheDocument()
    const row = within(section).getByRole('listitem')
    expect(row.textContent).toMatch(/^MMia Tacos ×3.*, 3 × 4\spts = \+12\spts.*With salsa/)
    expect(row).not.toHaveTextContent('Make dinner')
    // Why a taco of 2 pts counts as 4, once for all logs.
    expect(
      within(section).getByText('Medium priority doubles the points, from 2 to 4.'),
    ).toBeInTheDocument()
  })

  it('shows no name for a log without a pick, and no time for a log of an earlier day', async () => {
    const mia = { id: 2, username: 'Mia' }
    // Noon in Oslo: only the day is known. The 2nd log has a real time.
    const dayOnly = { option: null, completedAt: '2026-03-04T11:00:00.000Z' }
    const withTime = { option: null, completedAt: '2026-03-04T10:30:00.000Z' }
    setUp({ logs: [makeLog(2, mia, dayOnly), makeLog(1, mia, withTime)] })

    const rows = within(await sectionOf('Logs')).findAllByRole('listitem')
    expect((await rows).map((row) => row.textContent)).toEqual([
      expect.stringMatching(/^MMia\s+\+4\spts$/),
      expect.stringMatching(/^MMia\s+11:30(\sAM)?, \+4\spts$/),
    ])
  })

  it('has the same pencil by its logs, and a remove loads the numbers again', async () => {
    const { routes, fetchMock, user } = setUp({ logs: [makeLog(1, { id: 1, username: 'Alp' })] })
    routes['DELETE /api/completions/1'] = { body: { message: 'Completion deleted.' } }

    expect(screen.queryByRole('button', { name: /^Change/ })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
    await user.click(screen.getByRole('button', { name: /^Change Make dinner.* by Alp/ }))
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(await screen.findByText('Nothing logged yet this week.')).toBeInTheDocument()
    await waitFor(() => expect(sentBodies(fetchMock, 'GET', STATS)).toHaveLength(2))
    expect(screen.getByRole('heading', { name: 'Logs' })).toHaveFocus()
  })

  // This month has the log of 10 days ago, which this week does not have. Its numbers do not load.
  async function openMonthWithoutNumbers() {
    const old = makeLog(1, { id: 1, username: 'Alp' }, { completedAt: daysAgo(10) })
    const month = `GET ${LOGS}?period=month`
    const { routes, user } = setUp({
      stats: dinnerStats({ since: daysAgo(3) }),
      routes: {
        'GET /api/stats/chores/18?period=month': { status: 500, body: { error: 'No numbers.' } },
        [month]: { body: { completions: [old], next: null } },
      },
    })
    const period = await screen.findByRole('combobox', { name: 'Show history for' })
    await user.selectOptions(period, 'month')
    await findMessage('alert', 'No numbers.')
    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
    await user.click(screen.getByRole('button', { name: /^Change Make dinner.* by Alp/ }))

    async function moveTo(day, logsAfter) {
      const completedAt = `${day}T11:00:00.000Z`
      routes['PATCH /api/completions/1'] = { body: { completion: { ...old, completedAt } } }
      routes[month] = { body: { completions: logsAfter({ ...old, completedAt }), next: null } }
      await user.click(screen.getByRole('radio', { name: 'Pick a day' }))
      fireEvent.change(screen.getByLabelText('Day'), { target: { value: day } })
      await user.click(screen.getByRole('button', { name: 'Save' }))
      await findMessage('status', 'Moved Make dinner')
    }
    return { moveTo }
  }

  it('keeps a log that moved inside the picked period, when only its numbers do not load', async () => {
    const { moveTo } = await openMonthWithoutNumbers()
    await moveTo(lastDayKeys(10)[0], (log) => [log])

    const section = await sectionOf('Logs')
    expect(await within(section).findByRole('listitem')).toHaveTextContent('Tacos')
  })

  it('takes out a log that moved out of the picked period, when its numbers do not load', async () => {
    const { moveTo } = await openMonthWithoutNumbers()
    await moveTo(lastDayKeys(21)[0], () => [])

    const section = await sectionOf('Logs')
    await waitFor(() => expect(within(section).queryByRole('listitem')).not.toBeInTheDocument())
  })
})
