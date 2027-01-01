// The History page through the whole app with a fake API: the logs by day, the
// choice of a person, "Show more", edit mode with Remove, and the way to How often.

import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { markLogin } from '../auth/loginMark'
import {
  alpInFlat,
  emptyChart,
  findMessage,
  goBack,
  mockApi,
  renderApp,
  sentBodies,
} from '../test/helpers'

const HOUR_MS = 60 * 60 * 1000
const DAY_HOURS = 24
const PAGE = '/api/completions/page'
const mia = { id: 2, username: 'Mia', role: 'owner' }
const alp = { id: 1, username: 'Alp', role: 'member' }

function makeLog(id, user, createdHoursAgo, changes = {}) {
  const createdAt = new Date(Date.now() - createdHoursAgo * HOUR_MS).toISOString()
  return {
    id,
    task: { id: 10, name: 'Dishes', basePoints: 2, priority: 'medium' },
    option: null,
    quantity: 1,
    comment: null,
    user: { id: user.id, username: user.username },
    pointsEarned: 4,
    completedAt: createdAt,
    createdAt,
    ...changes,
  }
}

// Alp has 3 chores and a day off, Mia 5.
function chartOf(period, changes = {}) {
  const [from, to] = period === 'all' ? ['2026-12-01', '2026-12-31'] : ['2026-12-21', '2026-12-22']
  const person = { isMember: true, joinedOn: '2026-01-01' }
  return emptyChart({
    period,
    from,
    to,
    max: 5,
    buckets: [
      { from, to: from, days: 1 },
      { from: to, to, days: 1 },
    ],
    people: [
      { ...person, id: 1, username: 'Alp', color: 'blue', times: [3, 0], daysOff: [0, 1] },
      { ...person, id: 2, username: 'Mia', color: 'pink', times: [0, 5], daysOff: [0, 0] },
    ],
    ...changes,
  })
}

function findPerson(name) {
  return screen.findByRole('button', { name })
}

function setUp({
  user = alpInFlat,
  logs = [],
  next = null,
  path = '/history?chart=all',
  routes: extra = {},
} = {}) {
  markLogin()
  const group = { ...alpInFlat.group, inviteCode: null, members: [alp, mia] }
  const routes = {
    'GET /api/auth/me': { body: { user } },
    'GET /api/group': { body: { group } },
    [`GET ${PAGE}`]: { body: { completions: logs, next } },
    'GET /api/stats/chart?period=all': { body: chartOf('all') },
    ...extra,
  }
  const fetchMock = mockApi(routes)
  renderApp(path)
  return { routes, fetchMock, user: userEvent.setup() }
}

// The rows of the logs, without the people in the chart.
function logRows() {
  const chart = screen.queryByRole('list', { name: 'Chores of everyone' })
  return screen.getAllByRole('listitem').filter((row) => !chart?.contains(row))
}

function rowTexts() {
  return logRows().map((row) => row.textContent)
}

describe('the list', () => {
  it("groups the logs by the household's day, with all that was logged", async () => {
    const dinner = {
      task: { id: 18, name: 'Make dinner', basePoints: 1, priority: 'medium' },
      option: { id: 41, label: 'Tacos', points: 2 },
      quantity: 2,
      pointsEarned: 8,
      comment: 'With salsa',
      // 00:30 on Wednesday 4 March 2026 in Oslo.
      completedAt: '2026-03-03T23:30:00.000Z',
    }
    const gym = {
      task: { id: 19, name: 'Gym' },
      // Typed in too long ago for a Remove button.
      createdAt: '2026-03-03T22:30:00.000Z',
      pointsEarned: 0,
      // 23:30 on Tuesday 3 March in Oslo.
      completedAt: '2026-03-03T22:30:00.000Z',
    }
    setUp({ logs: [makeLog(2, mia, 50, dinner), makeLog(1, alp, 50, gym)] })

    const days = await screen.findAllByRole('heading', { level: 2 })
    // The order of the parts follows the device's language.
    expect(days.map((day) => day.textContent)).toEqual([
      expect.stringMatching(/^(?=.*Wednesday)(?=.*4)(?=.*March)/),
      expect.stringMatching(/^(?=.*Tuesday)(?=.*3)(?=.*March)/),
    ])
    const [first, second] = rowTexts()
    expect(first).toMatch(/^MMia Make dinner: Tacos ×2 (00:30|12:30\sAM), \+8\sptsWith salsa$/)
    expect(second).toMatch(/^AAlp Gym (23:30|11:30\sPM)$/)
  })

  it('opens the page of the chore with a tap on a log, and the arrow there goes back', async () => {
    const { user } = setUp({ logs: [makeLog(2, mia, 50)] })

    await user.click(await screen.findByRole('link', { name: /^Mia Dishes / }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Dishes' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to History' })).toHaveAttribute(
      'href',
      '/history?chart=all',
    )
  })

  it('says so when nothing was logged, and links to the chores', async () => {
    setUp()

    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log a chore' })).toHaveAttribute('href', '/')
  })

  it('shows the log of a deleted account as "Deleted member", with its points', async () => {
    setUp({ logs: [makeLog(1, { id: 7, username: 'Deleted member' }, 30)] })

    const row = (await screen.findByText('Deleted member')).closest('li')
    expect(row).toHaveTextContent('Deleted member Dishes')
    expect(row.textContent).toMatch(/, \+4\spts$/)
  })

  it('shows the error and loads again on "Try again"', async () => {
    const { routes, user } = setUp({
      routes: { [`GET ${PAGE}`]: { status: 503, body: { error: 'The database is down.' } } },
    })

    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()
    routes[`GET ${PAGE}`] = { body: { completions: [makeLog(1, mia, 30)], next: null } }
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(rowTexts()).toHaveLength(1))
  })
})

describe('the choice of a person', () => {
  const miaPage = {
    [`GET ${PAGE}?userId=2`]: { body: { completions: [makeLog(5, mia, 30)], next: null } },
  }

  it('shows only the logs of the person that is tapped in the chart, and all again', async () => {
    const { user } = setUp({
      logs: [makeLog(6, alp, 30), makeLog(5, mia, 30)],
      routes: miaPage,
    })
    const row = await findPerson('Mia')
    expect(row).toHaveAttribute('aria-pressed', 'false')
    expect(rowTexts()).toHaveLength(2)

    await user.click(row)
    await waitFor(() => expect(rowTexts()).toHaveLength(1))
    expect(row).toHaveAttribute('aria-pressed', 'true')
    expect(row).toHaveFocus()
    expect(await findMessage('status', 'Logs of Mia')).toBeInTheDocument()

    await user.click(row)
    await waitFor(() => expect(rowTexts()).toHaveLength(2))
    expect(row).toHaveAttribute('aria-pressed', 'false')
  })

  it('reads the person from the address', async () => {
    setUp({ path: '/history?chart=all&person=2', routes: miaPage })

    expect(await findPerson('Mia')).toHaveAttribute('aria-pressed', 'true')
    expect(rowTexts()).toHaveLength(1)
  })

  it('keeps the buttons when the logs of one person do not load', async () => {
    const { user } = setUp({
      logs: [makeLog(6, alp, 1)],
      routes: { [`GET ${PAGE}?userId=2`]: { status: 503, body: { error: 'No database.' } } },
    })

    await user.click(await findPerson('Mia'))

    expect(await findMessage('alert', 'No database.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit list' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Show everyone' }))
    await waitFor(() => expect(rowTexts()).toHaveLength(1))
  })

  it('keeps the page while the next logs and the next chart load, also when the first ones failed', async () => {
    const down = { status: 503, body: { error: 'No database.' } }
    const { user } = setUp({
      path: '/history?person=2&chart=all',
      routes: {
        [`GET ${PAGE}?userId=2`]: down,
        [`GET ${PAGE}`]: () => new Promise(() => {}),
        'GET /api/stats/chart?period=all': down,
        'GET /api/stats/chart?period=month': () => new Promise(() => {}),
      },
    })

    await user.click(await screen.findByRole('button', { name: 'Show everyone' }))
    const period = screen.getByRole('combobox', { name: 'Show history for' })
    expect(screen.getByText('Logs of everyone.')).toHaveFocus()

    await user.selectOptions(period, 'month')
    expect(period).toBeInTheDocument()
    expect(period).toHaveDisplayValue('This month')
  })

  it('moves the focus to the line about everyone when "Show everyone" goes away', async () => {
    const { user } = setUp({
      logs: [makeLog(6, alp, 1)],
      path: '/history?person=1&chart=all',
      routes: { [`GET ${PAGE}?userId=1`]: { body: { completions: [], next: null } } },
    })

    const everyone = await screen.findByRole('button', { name: 'Show everyone' })
    everyone.focus()
    await user.keyboard('{Enter}')

    expect(everyone).not.toBeInTheDocument()
    expect(screen.getByText(/^Logs of everyone\./)).toHaveFocus()
  })

  it('says whose list is empty, with the way to log only for yourself', async () => {
    const { user } = setUp({
      logs: [makeLog(6, alp, 30)],
      routes: {
        [`GET ${PAGE}?userId=1`]: { body: { completions: [], next: null } },
        [`GET ${PAGE}?userId=2`]: { body: { completions: [], next: null } },
      },
    })

    await user.click(await findPerson('Mia'))
    expect(await screen.findByText('Mia has no chores yet.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Log a chore' })).not.toBeInTheDocument()

    await user.click(await findPerson('Alp (you)'))
    expect(await screen.findByText('You have no chores yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log a chore' })).toBeInTheDocument()
  })

  it('shows How often for the same person, and keeps them on the way back', async () => {
    const allStats = {
      period: 'all',
      since: null,
      until: null,
      timeZone: 'Europe/Oslo',
      previous: null,
      chores: [],
    }
    const { user } = setUp({
      routes: { ...miaPage, 'GET /api/stats?period=all': { body: allStats } },
    })
    await user.click(await findPerson('Mia'))

    await user.click(screen.getByRole('link', { name: 'See how often' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'How often' })).toHaveFocus()
    expect(await screen.findByText('Mia has no chores yet.')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Back to History' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'History' })).toHaveFocus()
    expect(await findPerson('Mia')).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows everyone for a person who is not in the household', async () => {
    setUp({
      path: '/history?chart=all&person=99',
      logs: [makeLog(6, alp, 30)],
      routes: { [`GET ${PAGE}?userId=99`]: { body: { completions: [], next: null } } },
    })

    expect(await findMessage('status', 'Logs of everyone')).toBeInTheDocument()
    await waitFor(() => expect(rowTexts()).toHaveLength(1))
    expect(rowTexts()).toEqual([expect.stringContaining('Alp Dishes')])
  })

  it('says "Your logs" when you picked yourself', async () => {
    const { user } = setUp({
      routes: { [`GET ${PAGE}?userId=1`]: { body: { completions: [], next: null } } },
    })
    await user.click(await findPerson(/^Alp/))
    expect(await findMessage('status', 'Your logs')).toBeInTheDocument()
  })
})

describe('the choice of days', () => {
  const DECEMBER = 'from=2026-12-01&to=2026-12-31'
  const JULY = 'from=2026-07-01&to=2026-07-31'
  const none = { body: { completions: [], next: null } }
  const inJuly = makeLog(3, mia, 30, { completedAt: '2026-07-20T10:00:00.000Z' })
  const dayRoutes = {
    'GET /api/stats/chart?period=month': { body: chartOf('month', { firstDay: '2026-11-05' }) },
    'GET /api/stats/chart?period=year': { body: yearChart() },
    'GET /api/stats/chart?period=month&day=2026-07-01': {
      body: chartOf('month', {
        firstDay: '2026-07-20',
        winners: [{ month: '2026-07', userIds: [2] }],
      }),
    },
    'GET /api/stats/chart?period=month&day=2026-11-30': {
      body: chartOf('month', { firstDay: '2026-11-05' }),
    },
    [`GET ${PAGE}?${DECEMBER}`]: none,
    [`GET ${PAGE}?from=2026-01-01&to=2026-12-31`]: none,
    [`GET ${PAGE}?from=2026-11-01&to=2026-11-30`]: none,
    [`GET ${PAGE}?${JULY}`]: { body: { completions: [inJuly], next: null } },
    [`GET ${PAGE}?userId=1&${JULY}`]: none,
  }
  const days = () => screen.findByRole('combobox', { name: 'Show history for' })

  function yearChart() {
    const chart = chartOf('year')
    return {
      ...chart,
      from: '2026-01-01',
      to: '2026-12-31',
      today: '2026-12-23',
      earlier: '2025-12-31',
    }
  }

  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-23T12:00:00Z'), toFake: ['Date'] }))
  afterEach(() => vi.useRealTimers())

  it('opens on this month, and a tap on a month of the year shows its chart and logs', async () => {
    const { user } = setUp({ path: '/history', routes: dayRoutes })
    expect(await days()).toHaveDisplayValue('This month')
    expect(screen.getByText('Nothing logged yet this month.')).toBeInTheDocument()

    await user.selectOptions(await days(), 'This year')
    await user.click(await screen.findByRole('button', { name: 'July' }))

    expect(await days()).toHaveDisplayValue('July')
    await waitFor(() => expect(rowTexts()).toHaveLength(1))
    expect(rowTexts()[0]).toContain('Mia Dishes')
    expect(screen.getByRole('button', { name: 'Mia Won' })).toBeInTheDocument()
  })

  it('goes back and on with the arrows, and stops at both ends', async () => {
    const { user } = setUp({ path: '/history', routes: dayRoutes })
    const back = await screen.findByRole('button', { name: 'One month back' })
    const on = screen.getByRole('button', { name: 'One month on' })
    expect(on).toHaveAttribute('aria-disabled', 'true')

    await user.click(back)
    expect(await days()).toHaveDisplayValue('Last month')
    await waitFor(() => expect(back).toHaveAttribute('aria-disabled', 'true'))
    expect(back).toHaveFocus()

    await user.click(on)
    expect(await days()).toHaveDisplayValue('This month')
  })

  it('goes no further back than the first log, also while the chart loads', async () => {
    const { routes, user } = setUp({ path: '/history', routes: dayRoutes })
    const back = await screen.findByRole('button', { name: 'One month back' })
    routes['GET /api/stats/chart?period=month&day=2026-11-30'] = () => new Promise(() => {})

    await user.click(back)
    await user.click(back)

    expect(await days()).toHaveDisplayValue('Last month')
    expect(back).toHaveAttribute('aria-disabled', 'true')
  })

  it('has last week in the list, the same as one back from this week', async () => {
    // Wednesday 23 December 2026: last week is 14 to 20 December.
    const lastWeek = {
      'GET /api/stats/chart?period=week': { body: chartOf('week', { firstDay: '2026-12-14' }) },
      'GET /api/stats/chart?period=week&day=2026-12-20': { body: chartOf('week') },
      [`GET ${PAGE}?from=2026-12-21&to=2026-12-27`]: none,
      [`GET ${PAGE}?from=2026-12-14&to=2026-12-20`]: none,
      [`GET ${PAGE}?userId=2&from=2026-12-14&to=2026-12-20`]: none,
    }
    const { user } = setUp({ path: '/history', routes: { ...dayRoutes, ...lastWeek } })

    await user.selectOptions(await days(), 'Last week')
    expect(await days()).toHaveDisplayValue('Last week')
    expect(await screen.findByText('Nothing logged last week.')).toBeInTheDocument()
    await user.click(await findPerson('Mia'))
    expect(await screen.findByText('Mia has no chores last week.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'One week on' }))
    expect(await days()).toHaveDisplayValue('This week')
    await user.click(await findPerson('Mia'))
    await user.click(await screen.findByRole('button', { name: 'One week back' }))
    expect(await days()).toHaveDisplayValue('Last week')
    expect(await screen.findByText('Nothing logged last week.')).toBeInTheDocument()
  })

  it('has last month in the list after this month, in January the December before', async () => {
    // 00:30 on Friday 1 January 2027 in Oslo. In UTC it is still December.
    vi.setSystemTime(new Date('2026-12-31T23:30:00Z'))
    const january = 'from=2027-01-01&to=2027-01-31'
    const { user } = setUp({
      path: '/history',
      routes: {
        ...dayRoutes,
        'GET /api/stats/chart?period=month': {
          body: chartOf('month', { firstDay: '2026-12-05' }),
        },
        'GET /api/stats/chart?period=month&day=2026-12-31': { body: chartOf('month') },
        [`GET ${PAGE}?${january}`]: none,
        [`GET ${PAGE}?userId=2&${DECEMBER}`]: none,
      },
    })
    const names = within(await days())
      .getAllByRole('option')
      .map((option) => option.textContent)
    expect(names).toEqual([
      'All time',
      'This year',
      'This month',
      'Last month',
      'This week',
      'Last week',
    ])

    await user.selectOptions(await days(), 'Last month')
    expect(await days()).toHaveDisplayValue('Last month')
    expect(await screen.findByText('Nothing logged last month.')).toBeInTheDocument()
    await user.click(await findPerson('Mia'))
    expect(await screen.findByText('Mia has no chores last month.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'One month on' }))
    expect(await days()).toHaveDisplayValue('This month')
    await user.click(await findPerson('Mia'))
    await user.click(await screen.findByRole('button', { name: 'One month back' }))
    expect(await days()).toHaveDisplayValue('Last month')
  })

  it('opens from its old address, with the same days and person', async () => {
    setUp({ path: '/stats?person=1&chart=month&day=2026-07-01', routes: dayRoutes })

    expect(await screen.findByRole('heading', { level: 1, name: 'History' })).toBeInTheDocument()
    expect(await days()).toHaveDisplayValue('July')
    expect(await screen.findByText('You have no chores in July.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See how often' })).toHaveAttribute(
      'href',
      '/history/how-often?person=1&chart=month&day=2026-07-01',
    )
  })

  it('goes from an old month to this one in the list', async () => {
    const { user } = setUp({ path: '/history?chart=month&day=2026-07-01', routes: dayRoutes })
    await user.selectOptions(await days(), 'This month')
    expect(await days()).toHaveDisplayValue('This month')
  })

  it('keeps the month for another person, and says when they have nothing in it', async () => {
    const { user } = setUp({ path: '/history?chart=month&day=2026-07-01', routes: dayRoutes })

    await user.click(await findPerson('Alp (you)'))

    expect(await screen.findByText('You have no chores in July.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Log a chore' })).not.toBeInTheDocument()
    expect(await days()).toHaveDisplayValue('July')
  })

  it.each(['chart=month&day=2026-13-01', 'chart=month&day=2027-07-01', 'chart=decade'])(
    'shows this month for the wrong address %s',
    async (search) => {
      setUp({ path: `/history?${search}`, routes: dayRoutes })
      expect(await days()).toHaveDisplayValue('This month')
    },
  )

  it('keeps the days on the way to How often and back', async () => {
    const { user } = setUp({
      path: '/history?person=1&chart=month&day=2026-07-01',
      routes: {
        ...dayRoutes,
        'GET /api/stats?period=all': { body: { period: 'all', chores: [] } },
      },
    })

    await user.click(await screen.findByRole('link', { name: 'See how often' }))
    await user.click(await screen.findByRole('link', { name: 'Back to History' }))
    await screen.findByRole('heading', { level: 1, name: 'History' })

    expect(await days()).toHaveDisplayValue('July')
    expect(await findPerson('Alp (you)')).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('the chart', () => {
  const CHART = 'GET /api/stats/chart?period=all'
  const rowOf = async (name) => (await findPerson(name)).closest('li')

  it('says in words what the lines and the dots show, with a key for a day off', async () => {
    setUp({ routes: { [CHART]: { body: chartOf('all', { step: 'day' }) } } })

    expect(await rowOf('Alp (you)')).toHaveTextContent(
      /3 chores.*Most on (1 December|December 1): 3\. 1 day off\./,
    )
    expect(await rowOf('Mia')).toHaveTextContent('5 chores')
    expect(screen.getByText('Off')).toBeInTheDocument()
  })

  it('has no key when nobody was off, and no dot for a day off with a log', async () => {
    const chart = chartOf('all')
    chart.people[0].daysOff = [1, 0]
    setUp({ routes: { [CHART]: { body: chart } } })

    expect(await rowOf('Alp (you)')).toHaveTextContent('1 day off.')
    expect(screen.queryByText('Off')).not.toBeInTheDocument()
  })

  it('says who was not here yet, and who left has no button', async () => {
    const chart = chartOf('all')
    chart.people[1].joinedOn = '2027-01-05'
    chart.people.push({
      ...chart.people[1],
      id: 9,
      username: 'Leo',
      color: null,
      isMember: false,
      joinedOn: null,
    })
    setUp({ routes: { [CHART]: { body: chart } } })

    expect(await rowOf('Mia')).toHaveTextContent('Not here yet')
    expect(screen.getByText('Leo')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Leo' })).not.toBeInTheDocument()
  })

  it('shows its own error, and the logs stay', async () => {
    const { routes, user } = setUp({
      logs: [makeLog(1, mia, 30)],
      routes: { [CHART]: { status: 503, body: { error: 'No chart.' } } },
    })
    expect(await findMessage('alert', 'No chart.')).toBeInTheDocument()
    expect(rowTexts()).toHaveLength(1)

    routes[CHART] = { body: chartOf('all') }
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await findPerson('Mia')).toBeInTheDocument()
  })
})

describe('show more', () => {
  const NEXT = '2026-12-01T10:00:00.000Z_2'
  const NEXT_PAGE = `GET ${PAGE}?after=${NEXT}`

  it('adds the next page under the list, and moves the focus to its first log', async () => {
    const { user } = setUp({
      logs: [makeLog(3, alp, 30), makeLog(2, mia, 31)],
      next: NEXT,
      routes: {
        [NEXT_PAGE]: { body: { completions: [makeLog(1, mia, 80)], next: null } },
      },
    })

    await user.click(await screen.findByRole('button', { name: 'Show more' }))

    await waitFor(() => expect(rowTexts()).toHaveLength(3))
    expect(logRows()[2]).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
  })

  it('loads the list again when the app comes back, but not over an opened page', async () => {
    const { fetchMock, user } = setUp({
      logs: [makeLog(3, alp, 30), makeLog(2, mia, 31)],
      next: NEXT,
      routes: {
        [NEXT_PAGE]: { body: { completions: [makeLog(1, mia, 80)], next: null } },
      },
    })
    await screen.findByRole('button', { name: 'Show more' })
    const loads = () => sentBodies(fetchMock, 'GET', PAGE).length
    let now = Date.now()
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const comeBack = () => act(async () => void window.dispatchEvent(new Event('focus')))

    now += 6000
    await comeBack()
    expect(loads()).toBe(2)

    await user.click(screen.getByRole('button', { name: 'Show more' }))
    await waitFor(() => expect(rowTexts()).toHaveLength(3))
    now += 6000
    await comeBack()
    expect(loads()).toBe(2)
    expect(rowTexts()).toHaveLength(3)
  })

  it.each(['before', 'after'])(
    'keeps the next page when the list, which loads again as the app comes back, is there %s it',
    async (order) => {
      let answerFirst
      let answerNext
      const firstPage = () => ({
        body: { completions: [makeLog(3, alp, 30), makeLog(2, mia, 31)], next: NEXT },
      })
      const { routes, user } = setUp({
        routes: {
          [`GET ${PAGE}`]: firstPage(),
          [NEXT_PAGE]: { body: { completions: [makeLog(1, mia, 80)], next: null } },
        },
      })
      await screen.findByRole('button', { name: 'Show more' })
      const nextPage = routes[NEXT_PAGE]
      routes[`GET ${PAGE}`] = () => new Promise((resolve) => (answerFirst = resolve))
      routes[NEXT_PAGE] = () => new Promise((resolve) => (answerNext = resolve))

      const later = Date.now() + 6000
      vi.spyOn(Date, 'now').mockImplementation(() => later)
      await act(async () => void window.dispatchEvent(new Event('focus')))
      await user.click(screen.getByRole('button', { name: 'Show more' }))
      const answerList = () => act(async () => answerFirst(firstPage()))
      if (order === 'before') {
        await answerList()
      }
      routes[NEXT_PAGE] = nextPage
      await act(async () => answerNext(nextPage))
      if (order === 'after') {
        await answerList()
      }

      await waitFor(() => expect(rowTexts()).toHaveLength(3))
      expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
    },
  )

  it('has the opened pages again after Back, all at once, also when something was saved', async () => {
    const mine = makeLog(3, alp, 30)
    const { routes, user } = setUp({
      logs: [mine, makeLog(2, mia, 31)],
      next: NEXT,
      routes: {
        [NEXT_PAGE]: { body: { completions: [makeLog(1, mia, 80)], next: null } },
        'DELETE /api/completions/3': { body: { message: 'Completion deleted.' } },
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Show more' }))
    await waitFor(() => expect(rowTexts()).toHaveLength(3))

    await user.click(within(logRows()[2]).getByRole('link'))
    await waitFor(() => expect(screen.queryByText('How often')).not.toBeInTheDocument())
    goBack()
    await screen.findByRole('heading', { level: 1, name: 'History' })
    await waitFor(() => expect(rowTexts().length).toBeGreaterThan(0))
    expect(rowTexts()).toHaveLength(3)

    await user.click(screen.getByRole('button', { name: 'Edit list' }))
    await user.click(screen.getByRole('button', { name: /^Change Dishes.* by Alp/ }))
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(rowTexts()).toHaveLength(2))
    routes[`GET ${PAGE}`] = { body: { completions: [makeLog(2, mia, 31)], next: NEXT } }
    await user.click(within(logRows()[1]).getByRole('link'))
    goBack()
    await screen.findByRole('heading', { level: 1, name: 'History' })
    await waitFor(() => expect(rowTexts().length).toBeGreaterThan(0))
    expect(rowTexts()).toHaveLength(2)
  })

  it('has the first page after Back when the opened ones do not load', async () => {
    const { routes, user } = setUp({
      logs: [makeLog(3, alp, 30)],
      next: NEXT,
      routes: { [NEXT_PAGE]: { body: { completions: [makeLog(1, mia, 80)], next: null } } },
    })
    await user.click(await screen.findByRole('button', { name: 'Show more' }))
    await waitFor(() => expect(rowTexts()).toHaveLength(2))
    await user.click(within(logRows()[1]).getByRole('link'))
    routes[NEXT_PAGE] = { status: 503, body: { error: 'The database is down.' } }

    goBack()

    expect(await screen.findByRole('button', { name: 'Show more' })).toBeInTheDocument()
    expect(rowTexts()).toHaveLength(1)
  })

  it('keeps the list and says what went wrong when the next page fails', async () => {
    const { routes, user } = setUp({
      logs: [makeLog(3, alp, 30)],
      next: NEXT,
      routes: { [NEXT_PAGE]: { status: 503, body: { error: 'The database is down.' } } },
    })

    await user.click(await screen.findByRole('button', { name: 'Show more' }))
    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()
    expect(rowTexts()).toHaveLength(1)

    routes[NEXT_PAGE] = { body: { completions: [makeLog(1, mia, 80)], next: null } }
    await user.click(screen.getByRole('button', { name: 'Show more' }))
    await waitFor(() => expect(rowTexts()).toHaveLength(2))
  })

  it('leaves the focus alone when the person picked someone else before it came', async () => {
    let answer
    const { user } = setUp({
      logs: [makeLog(3, alp, 30), makeLog(2, mia, 31)],
      next: NEXT,
      routes: {
        [NEXT_PAGE]: () => new Promise((resolve) => (answer = resolve)),
        [`GET ${PAGE}?userId=2`]: { body: { completions: [makeLog(2, mia, 31)], next: null } },
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Show more' }))
    await user.click(await findPerson('Mia'))
    await waitFor(() => expect(rowTexts()).toHaveLength(1))

    await act(async () => answer({ body: { completions: [makeLog(1, mia, 80)], next: null } }))

    expect(await findPerson('Mia')).toHaveFocus()
    expect(rowTexts()).toHaveLength(1)
  })

  it('leaves the error behind when the person picks someone else', async () => {
    const { user } = setUp({
      logs: [makeLog(3, alp, 30), makeLog(2, mia, 31)],
      next: NEXT,
      routes: {
        [NEXT_PAGE]: { status: 503, body: { error: 'The database is down.' } },
        [`GET ${PAGE}?userId=2`]: { body: { completions: [makeLog(2, mia, 31)], next: null } },
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Show more' }))
    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()

    await user.click(await findPerson('Mia'))

    await waitFor(() => expect(rowTexts()).toHaveLength(1))
    expect(screen.queryByText('The database is down.')).not.toBeInTheDocument()
  })
})

describe('edit mode', () => {
  // The names of the buttons in each row, newest log first.
  function rowButtons() {
    return logRows().map(
      (row) => within(row).queryByRole('button')?.getAttribute('aria-label') ?? null,
    )
  }

  async function startEditing(user) {
    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
  }

  // The pencil of your own log, then Remove in its form, which asks first.
  async function askToRemove(user, name) {
    await user.click(screen.getByRole('button', { name }))
    await user.click(screen.getByRole('button', { name: 'Remove' }))
  }

  it('shows no button in the rows before the pencil, and none after the crossed-out pencil', async () => {
    const { user } = setUp({ logs: [makeLog(1, alp, 1), makeLog(2, mia, 2)] })
    await screen.findAllByRole('listitem')
    expect(rowButtons()).toEqual([null, null])

    await startEditing(user)
    // The same words as on Chores.
    const done = screen.getByRole('button', { name: 'Stop editing' })
    expect(done).toHaveFocus()
    expect(await findMessage('status', 'Edit mode is on.')).toBeInTheDocument()
    // Nothing leaves its place.
    expect(screen.getByRole('link', { name: 'See how often' })).toBeInTheDocument()
    expect(rowButtons()).toEqual([expect.stringMatching(/^Change Dishes by Alp/), null])

    await user.click(done)
    expect(screen.getByRole('button', { name: 'Edit list' })).toHaveFocus()
    expect(screen.getByRole('link', { name: 'See how often' })).toBeInTheDocument()
    expect(rowButtons()).toEqual([null, null])
  })

  it('keeps the room of the button in every row, so nothing moves', async () => {
    const { user } = setUp({ logs: [makeLog(1, alp, 1), makeLog(2, mia, 2)] })
    const rooms = () => logRows().map((row) => row.querySelectorAll('.size-11').length)
    await screen.findByRole('button', { name: 'Edit list' })

    expect(rooms()).toEqual([1, 1])
    await startEditing(user)
    expect(rooms()).toEqual([1, 1])
  })

  it('says why no log has a button when yours are too old', async () => {
    const { user } = setUp({ logs: [makeLog(1, mia, 1), makeLog(2, alp, 30 * DAY_HOURS + 1)] })

    await startEditing(user)

    expect(screen.getByText('Logs older than 30 days stay.')).toBeInTheDocument()
    expect(rowButtons()).toEqual([null, null])
    expect(document.querySelector('li .size-11')).toBeNull()
  })

  it('has no pencil for a member between the logs of others', async () => {
    setUp({ logs: [makeLog(1, mia, 1)] })

    await screen.findAllByRole('listitem')
    expect(screen.queryByRole('button', { name: 'Edit list' })).not.toBeInTheDocument()
  })

  it('lets a member change only their own logs, up to 30 days', async () => {
    const { user } = setUp({
      logs: [
        makeLog(1, alp, 23),
        makeLog(2, mia, 23),
        makeLog(3, alp, 25),
        makeLog(4, alp, 30 * DAY_HOURS - 1),
        makeLog(5, alp, 30 * DAY_HOURS + 1),
      ],
    })
    await startEditing(user)

    const ownLog = expect.stringMatching(/^Change Dishes by Alp/)
    expect(rowButtons()).toEqual([ownLog, null, ownLog, ownLog, null])
  })

  it('lets an admin remove the logs of others up to 30 days, and not change them', async () => {
    const { user } = setUp({
      user: { ...alpInFlat, role: 'admin' },
      logs: [
        makeLog(1, mia, 1),
        makeLog(2, mia, 30 * DAY_HOURS - 1),
        makeLog(3, mia, 30 * DAY_HOURS + 1),
      ],
    })
    await startEditing(user)

    const boxes = logRows().map((row) => within(row).queryByRole('checkbox') !== null)
    expect(boxes).toEqual([true, true, false])
    expect(rowButtons()).toEqual([null, null, null])
  })

  it('says to a member why some logs have no button, and nothing to an admin', async () => {
    const logs = [makeLog(1, mia, 1), makeLog(2, alp, 2)]
    const { user } = setUp({ logs })
    await startEditing(user)
    expect(screen.getByText('You can change only your own logs.')).toBeInTheDocument()
    cleanup()

    setUp({ user: { ...alpInFlat, role: 'admin' }, logs })
    await startEditing(user)
    expect(screen.queryByText(/only your own logs/)).not.toBeInTheDocument()
  })

  it('has the pencil when your own log can come with "Show more", and says where it is', async () => {
    const next = '2026-12-01T10:00:00.000Z_2'
    const { user } = setUp({
      logs: [makeLog(3, mia, 2)],
      next,
      routes: {
        [`GET ${PAGE}?after=${next}`]: { body: { completions: [makeLog(1, alp, 80)], next: null } },
        [`GET ${PAGE}?userId=2`]: { body: { completions: [makeLog(3, mia, 2)], next } },
      },
    })

    await startEditing(user)
    expect(rowButtons()).toEqual([null])
    const hint = 'You can change only your own logs. "Show more" has the older ones.'
    expect(screen.getByText(hint)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show more' }))
    await waitFor(() =>
      expect(rowButtons()).toEqual([null, expect.stringMatching(/^Change Dishes by Alp/)]),
    )
    expect(screen.queryByText(hint)).not.toBeInTheDocument()

    // Among the logs of Mia none can be yours.
    await user.click(await findPerson('Mia'))
    await waitFor(() => expect(rowTexts()).toHaveLength(1))
    expect(screen.queryByRole('button', { name: 'Stop editing' })).not.toBeInTheDocument()
  })

  it('keeps "Show more" when every log on the page is removed', async () => {
    const next = '2026-12-01T10:00:00.000Z_3'
    const { routes, user } = setUp({ logs: [makeLog(3, alp, 1)], next })
    routes['DELETE /api/completions/3'] = { body: { message: 'Completion deleted.' } }
    await startEditing(user)

    await askToRemove(user, /^Change Dishes by Alp/)
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(await findMessage('status', 'Removed Dishes')).toBeInTheDocument()
    expect(logRows()).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Show more' })).toBeInTheDocument()
  })

  it('says which log each button is for, also of one chore on one day', async () => {
    const dinner = {
      task: { id: 18, name: 'Make dinner', basePoints: 1, priority: 'low' },
      pointsEarned: 1,
    }
    const { user } = setUp({
      logs: [
        makeLog(1, alp, 1, {
          ...dinner,
          option: { id: 41, label: 'Tacos' },
          quantity: 2,
          // 18:05 on Wednesday 4 March 2026 in Oslo.
          completedAt: '2026-03-04T17:05:00.000Z',
        }),
        // Only the day is known.
        makeLog(2, alp, 1, { ...dinner, completedAt: '2026-03-04T11:00:00.000Z' }),
      ],
    })
    await startEditing(user)

    const [first, second] = rowButtons()
    expect(first).toMatch(/^Change Make dinner: Tacos ×2 by Alp, .*Wednesday.*, (18:05|6:05\sPM)$/)
    expect(second).toMatch(/^Change Make dinner by Alp, .*Wednesday((?!\d:\d).)*$/)

    await askToRemove(user, first)
    expect(screen.getByText(/^Remove your "Make dinner: Tacos ×2" from/)).toHaveTextContent(
      /Wednesday.*, (18:05|6:05\sPM)\? You lose 1 pt\.$/,
    )
  })

  it('asks first, with the chore and the day, then removes the log and says so', async () => {
    // Typed in 5 days ago, for Wednesday 4 March 2026.
    const old = makeLog(3, alp, 5 * DAY_HOURS, { completedAt: '2026-03-04T11:00:00.000Z' })
    const { routes, fetchMock, user } = setUp({ logs: [old] })
    routes['DELETE /api/completions/3'] = { body: { message: 'Completion deleted.' } }
    await startEditing(user)

    await askToRemove(user, /^Change Dishes by Alp/)

    const question = screen.getByText(/^Remove your "Dishes" from/)
    expect(question).toHaveTextContent(
      /^Remove your "Dishes" from (?=.*Wednesday)(?=.*4)(?=.*March).*\? You lose 4 pts\.$/,
    )
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/3')).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(await findMessage('status', 'Removed Dishes')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/3')).toHaveLength(1)
  })

  it('asks first also for your own log of today, and moves the focus to the next log', async () => {
    const { routes, fetchMock, user } = setUp({ logs: [makeLog(2, alp, 1), makeLog(1, mia, 30)] })
    routes['DELETE /api/completions/2'] = { body: { message: 'Completion deleted.' } }
    await startEditing(user)

    await askToRemove(user, /^Change Dishes by Alp/)
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/2')).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(await findMessage('status', 'Removed Dishes')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/2')).toHaveLength(1)
    expect(rowTexts()).toHaveLength(1)
    expect(logRows()[0]).toHaveFocus()
  })

  it('moves the focus to the heading after the only log is removed, and ends', async () => {
    const { routes, user } = setUp({ logs: [makeLog(1, alp, 1)] })
    routes['DELETE /api/completions/1'] = { body: { message: 'Completion deleted.' } }
    await startEditing(user)

    await askToRemove(user, /^Change Dishes by Alp/)
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'History' })).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Stop editing' })).not.toBeInTheDocument()
  })

  // "Make dinner", 2 points at medium priority, with Lasagne under Pasta.
  const dinner = {
    id: 18,
    name: 'Make dinner',
    basePoints: 2,
    priority: 'medium',
    hasOptions: true,
    membersAddOptions: true,
    requiresComment: false,
    options: [
      { id: 1, label: 'Pasta', kindKey: 'pasta', parentId: null },
      { id: 20, label: 'Lasagne', kindKey: null, parentId: 1 },
    ].map((option) => ({ ...option, points: 2, isActive: true, timesLately: 0 })),
  }
  const yesterdayNoon = new Date(Date.now() - DAY_HOURS * HOUR_MS).toISOString()
  const lasagne = (id, changes) =>
    makeLog(id, alp, 1, {
      task: { id: 18, name: 'Make dinner' },
      option: { id: 20, label: 'Lasagne' },
      completedAt: yesterdayNoon,
      ...changes,
    })

  async function removeFirst(user) {
    await user.click(screen.getAllByRole('button', { name: /^Change / })[0])
    if (screen.queryByRole('group', { name: 'Which day was it?' })) {
      await user.click(screen.getByRole('button', { name: 'Remove' }))
    }
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    return screen.queryByRole('button', { name: 'Log it again' })
  }

  it('logs your removed log again, with its day, dish, amount and note filled in', async () => {
    const wrong = lasagne(2, { quantity: 2, comment: 'With salad' })
    const { routes, fetchMock, user } = setUp({ logs: [wrong, makeLog(1, mia, 80)] })
    routes['GET /api/tasks'] = { body: { tasks: [dinner] } }
    routes['DELETE /api/completions/2'] = { body: { message: 'Completion deleted.' } }
    routes['POST /api/tasks/18/complete'] = {
      status: 201,
      body: { completion: lasagne(3), sameDay: null },
    }
    await startEditing(user)

    const again = await removeFirst(user)
    expect(rowTexts()).toEqual([
      'Removed Make dinner: LasagneLog it again',
      expect.stringContaining('Mia'),
    ])
    expect(again.closest('li')).toHaveFocus()
    await user.click(again)

    const sheet = screen.getByRole('dialog', { name: 'Pasta' })
    expect(
      within(sheet).getByRole('button', { name: '2×, for yesterday, with a note' }),
    ).toBeVisible()
    await user.click(within(sheet).getByRole('button', { name: /^2×/ }))
    await user.click(within(sheet).getByRole('button', { name: 'One less' }))
    await user.click(
      within(sheet).getByRole('button', { name: /^Log Lasagne for yesterday, \+4\spts$/ }),
    )

    expect(await findMessage('status', 'Logged Make dinner: Lasagne')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/18/complete')).toEqual([
      {
        quantity: 1,
        comment: 'With salad',
        selectedOptionId: 20,
        completedAt: yesterdayNoon,
      },
    ])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByText('Log it again')).not.toBeInTheDocument()
    expect(rowTexts()).toEqual([
      expect.stringContaining('Alp Make dinner: Lasagne'),
      expect.stringContaining('Mia'),
    ])
    expect(logRows()[0]).toHaveFocus()
  })

  it('leaves a log for a day further down to "Show more", where it shows once', async () => {
    const next = '2026-12-01T10:00:00.000Z_1'
    const older = new Date(Date.now() - 6 * DAY_HOURS * HOUR_MS).toISOString()
    const again = lasagne(3, { completedAt: older })
    const { routes, user } = setUp({ logs: [lasagne(2), makeLog(1, mia, 80)], next })
    routes['GET /api/tasks'] = { body: { tasks: [dinner] } }
    routes['DELETE /api/completions/2'] = { body: { message: 'Completion deleted.' } }
    routes['POST /api/tasks/18/complete'] = { status: 201, body: { completion: again } }
    routes[`GET ${PAGE}?after=${next}`] = { body: { completions: [again], next: null } }
    await startEditing(user)
    await user.click(await removeFirst(user))
    await user.click(screen.getByRole('button', { name: /^Log Lasagne/ }))
    await findMessage('status', 'Logged Make dinner: Lasagne')
    expect(rowTexts()).toEqual([expect.stringContaining('Mia')])

    await user.click(screen.getByRole('button', { name: 'Show more' }))

    await waitFor(() => expect(rowTexts()).toHaveLength(2))
    expect(rowTexts()[1]).toContain('Lasagne')
  })

  it('shows the error in the row when the sheet was closed, and loads the logs again', async () => {
    const { routes, user } = setUp({ logs: [lasagne(2), makeLog(1, mia, 80)] })
    routes['GET /api/tasks'] = { body: { tasks: [dinner] } }
    routes['DELETE /api/completions/2'] = { body: { message: 'Completion deleted.' } }
    let answer
    routes['POST /api/tasks/18/complete'] = () => new Promise((resolve) => (answer = resolve))
    await startEditing(user)
    await user.click(await removeFirst(user))
    await user.click(screen.getByRole('button', { name: /^Log Lasagne/ }))
    await user.click(screen.getByRole('button', { name: 'Close' }))

    // It was saved, and only the answer got lost.
    routes[`GET ${PAGE}`] = {
      body: { completions: [lasagne(3), makeLog(1, mia, 80)], next: null },
    }
    await act(async () => answer({ status: 503, body: { error: 'The database is down.' } }))

    const error = await findMessage('alert', 'The database is down.')
    expect(error.closest('li')).toHaveTextContent('Log it again')
    await waitFor(() => expect(rowTexts()).toHaveLength(3))
  })

  it('another dish than the removed one is one tap in the same sheet', async () => {
    const { routes, user } = setUp({ logs: [lasagne(2)] })
    routes['GET /api/tasks'] = { body: { tasks: [dinner] } }
    routes['DELETE /api/completions/2'] = { body: { message: 'Completion deleted.' } }
    await startEditing(user)

    // It was the only log: edit mode ends, and the way back stays.
    const again = await removeFirst(user)
    expect(screen.queryByText('Nothing logged yet.')).not.toBeInTheDocument()
    await user.click(again)
    await user.click(screen.getByRole('button', { name: 'Back' }))

    const sheet = screen.getByRole('dialog', { name: 'Make dinner' })
    expect(within(sheet).getByRole('button', { name: 'For yesterday' })).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'Just log it for yesterday' })).toBeVisible()
  })

  it('offers it only for a chore and a day that can be logged', async () => {
    const old = new Date(Date.now() - 32 * DAY_HOURS * HOUR_MS).toISOString()
    const { routes, user } = setUp({
      user: { ...alpInFlat, role: 'admin' },
      logs: [
        makeLog(3, alp, 2, { task: { id: 77, name: 'Archived chore' } }),
        lasagne(2, { completedAt: old }),
      ],
    })
    routes['GET /api/tasks'] = { body: { tasks: [dinner] } }
    for (const id of [2, 3]) {
      routes[`DELETE /api/completions/${id}`] = { body: { message: 'Completion deleted.' } }
    }
    await startEditing(user)

    expect(await removeFirst(user)).not.toBeInTheDocument()
    expect(await removeFirst(user)).not.toBeInTheDocument()
    expect(screen.getByText('Nothing logged yet.')).toBeInTheDocument()
  })

  it('takes the offer away with the crossed-out pencil', async () => {
    const { routes, user } = setUp({ logs: [lasagne(2), makeLog(1, alp, 50)] })
    routes['GET /api/tasks'] = { body: { tasks: [dinner] } }
    routes['DELETE /api/completions/2'] = { body: { message: 'Completion deleted.' } }
    await startEditing(user)
    expect(await removeFirst(user)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Stop editing' }))

    expect(screen.queryByText('Log it again')).not.toBeInTheDocument()
    expect(rowTexts()).toHaveLength(1)
  })

  it('keeps the log when a remove fails, with the error in its row, until "Cancel"', async () => {
    const { routes, user } = setUp({ logs: [makeLog(3, alp, 5), makeLog(1, mia, 30)] })
    routes['DELETE /api/completions/3'] = { status: 503, body: { error: 'The database is down.' } }
    await startEditing(user)
    await askToRemove(user, /^Change Dishes by Alp/)
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    const error = await findMessage('alert', 'The database is down.')
    expect(error.closest('li')).toBe(logRows()[0])
    expect(rowTexts()).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('The database is down.')).not.toBeInTheDocument()
  })

  it('closes an open question with the crossed-out pencil', async () => {
    const { user } = setUp({ logs: [makeLog(1, alp, 1)] })
    await startEditing(user)
    await askToRemove(user, /^Change Dishes by Alp/)
    expect(screen.getByText(/^Remove your "Dishes"/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Stop editing' }))
    expect(screen.queryByText(/^Remove your "Dishes"/)).not.toBeInTheDocument()

    await startEditing(user)
    expect(screen.queryByText(/^Remove your "Dishes"/)).not.toBeInTheDocument()
  })

  it('takes out a log that is gone already, and says so', async () => {
    const { routes, user } = setUp({ logs: [makeLog(2, alp, 1), makeLog(1, mia, 30)] })
    routes['DELETE /api/completions/2'] = {
      status: 404,
      body: { error: 'This log is gone already.' },
    }
    await startEditing(user)

    await askToRemove(user, /^Change Dishes by Alp/)
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(await findMessage('status', 'This log is gone already.')).toBeInTheDocument()
    expect(rowTexts()).toHaveLength(1)
  })

  it("lets an admin remove someone else's log only after a confirm", async () => {
    const yesterday = new Date(Date.now() - DAY_HOURS * HOUR_MS).toISOString()
    const { routes, fetchMock, user } = setUp({
      user: { ...alpInFlat, role: 'admin' },
      logs: [
        makeLog(1, alp, 1),
        makeLog(2, mia, 1, { completedAt: yesterday }),
        makeLog(3, mia, 31 * DAY_HOURS),
      ],
    })
    routes['POST /api/completions/remove'] = { body: { message: 'Completions deleted.' } }
    await startEditing(user)

    await user.click(screen.getByRole('checkbox', { name: /^Pick Dishes by Mia, yesterday/ }))
    await user.click(screen.getByRole('button', { name: 'Remove 1' }))
    expect(screen.getByText('Remove Mia\'s "Dishes"? They lose 4 pts.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Remove 1' })).toHaveFocus()
    expect(sentBodies(fetchMock, 'POST', '/api/completions/remove')).toEqual([])

    await user.click(screen.getByRole('button', { name: 'Remove 1' }))
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(await findMessage('status', 'Removed Dishes')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/completions/remove')).toEqual([{ ids: [2] }])
    expect(rowTexts()).toHaveLength(2)
    expect(logRows()[1]).toHaveFocus()
  })
})

describe('the day of your own log', () => {
  const CHANGE = 'PATCH /api/completions/3'
  const TODAY_NOW = '2026-12-23T12:00:00.000Z'
  const typedToday = { createdAt: '2026-12-23T09:00:00.000Z' }
  // 10:00 in Oslo.
  const mine = makeLog(3, alp, 0, { ...typedToday, completedAt: '2026-12-23T09:00:00.000Z' })
  const older = makeLog(2, mia, 0, { ...typedToday, completedAt: '2026-12-22T17:00:00.000Z' })
  const movedTo = (completedAt) => ({ body: { completion: { ...mine, completedAt } } })
  const day = (name) => screen.getByRole('radio', { name })
  const press = (user, name) => user.click(screen.getByRole('button', { name }))

  beforeEach(() => vi.useFakeTimers({ now: new Date(TODAY_NOW), toFake: ['Date'] }))
  afterEach(() => vi.useRealTimers())

  async function openForm(options) {
    const all = setUp({ logs: [mine, older], ...options })
    await all.user.click(await screen.findByRole('button', { name: 'Edit list' }))
    await press(all.user, /^Change Dishes by Alp/)
    return all
  }

  it('says how to change the rest', async () => {
    const tasks = [{ id: 10, name: 'Dishes', options: [] }]
    await openForm({ routes: { 'GET /api/tasks': { body: { tasks } } } })
    expect(await screen.findByText(/^Something else wrong\? Remove it/)).toBeInTheDocument()
  })

  it('does not say it for an archived chore, which offers no "Log it again"', async () => {
    await openForm({ routes: { 'GET /api/tasks': { body: { tasks: [] } } } })
    expect(screen.queryByText(/^Something else wrong/)).not.toBeInTheDocument()
  })

  it('moves to yesterday in the list, says so, and keeps the rest', async () => {
    const { fetchMock, user } = await openForm({
      routes: { [CHANGE]: movedTo('2026-12-22T11:00:00.000Z') },
    })
    expect(screen.getByRole('group', { name: 'Which day was it?' })).toBeInTheDocument()
    expect(day('Today')).toBeChecked()

    await user.click(day('Yesterday'))
    await press(user, 'Save')

    expect(await findMessage('status', 'Moved Dishes to yesterday.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/completions/3')).toEqual([{ day: '2026-12-22' }])
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Today' })).not.toBeInTheDocument()
    // Under the log of Mia at 18:00, and it has no time any more.
    expect(rowTexts()).toEqual([
      expect.stringMatching(/^MMia Dishes/),
      expect.stringMatching(/^AAlp Dishes \+4\spts$/),
    ])
    expect(logRows()[1]).toHaveFocus()
    expect(sentBodies(fetchMock, 'GET', '/api/stats/chart?period=all')).toHaveLength(2)
  })

  it('takes a picked day, and says what is wrong with it before it is sent', async () => {
    const { fetchMock, user } = await openForm({
      routes: { [CHANGE]: movedTo('2026-12-10T11:00:00.000Z') },
    })
    await user.click(day('Pick a day'))
    await press(user, 'Save')
    expect(await findMessage('alert', 'Pick the day you did it.')).toBeInTheDocument()

    const field = screen.getByLabelText('Day')
    fireEvent.change(field, { target: { value: '2026-12-24' } })
    await press(user, 'Save')
    expect(await findMessage('alert', 'Pick a day that is not in the future.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/completions/3')).toEqual([])

    fireEvent.change(field, { target: { value: '2026-12-10' } })
    await press(user, 'Save')
    await waitFor(() =>
      expect(sentBodies(fetchMock, 'PATCH', '/api/completions/3')).toEqual([{ day: '2026-12-10' }]),
    )
    expect(await findMessage('status', 'Moved Dishes to Thursday')).toBeInTheDocument()
  })

  it('sends nothing for the same day, and goes back to the pencil', async () => {
    const { fetchMock, user } = await openForm()

    await press(user, 'Save')

    expect(sentBodies(fetchMock, 'PATCH', '/api/completions/3')).toEqual([])
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Change Dishes by Alp/ })).toHaveFocus()
  })

  it('leaves the list when that day is not in it, and shows in the list of that day', async () => {
    const lists = {
      'GET /api/stats/chart?period=week': { body: chartOf('week', { firstDay: '2026-12-14' }) },
      'GET /api/stats/chart?period=week&day=2026-12-20': { body: chartOf('week') },
      [`GET ${PAGE}?from=2026-12-21&to=2026-12-27`]: {
        body: { completions: [mine, older], next: null },
      },
      [CHANGE]: movedTo('2026-12-20T11:00:00.000Z'),
    }
    const { routes, user } = await openForm({ path: '/history?chart=week', routes: lists })
    routes[`GET ${PAGE}?from=2026-12-14&to=2026-12-20`] = {
      body: { completions: [{ ...mine, completedAt: '2026-12-20T11:00:00.000Z' }], next: null },
    }
    await user.click(day('Pick a day'))
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '2026-12-20' } })
    await press(user, 'Save')
    await findMessage('status', 'Moved Dishes to Sunday')
    expect(rowTexts()).toEqual([expect.stringMatching(/^MMia Dishes/)])

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Show history for' }),
      'Last week',
    )

    await waitFor(() => expect(rowTexts()).toEqual([expect.stringMatching(/^AAlp Dishes/)]))
  })

  it('keeps the form with the error when the save fails', async () => {
    const { user } = await openForm({
      routes: { [CHANGE]: { status: 400, body: { error: 'Not this day.' } } },
    })
    await user.click(day('Yesterday'))
    await press(user, 'Save')

    const error = await findMessage('alert', 'Not this day.')
    expect(error.closest('li')).toBe(logRows()[0])
    expect(day('Yesterday')).toBeChecked()
  })

  it('takes out a log that is gone already, and says so', async () => {
    const { user } = await openForm({
      routes: { [CHANGE]: { status: 404, body: { error: 'This log is gone already.' } } },
    })
    await user.click(day('Yesterday'))
    await press(user, 'Save')

    expect(await findMessage('status', 'This log is gone already.')).toBeInTheDocument()
    expect(rowTexts()).toHaveLength(1)
  })

  it('is only for your own log: an admin can only remove that of somebody else', async () => {
    const { user } = await openForm({ user: { ...alpInFlat, role: 'admin' } })
    await press(user, 'Cancel')

    expect(screen.getByRole('checkbox', { name: /^Pick Dishes by Mia/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Dishes by Mia/ })).not.toBeInTheDocument()
  })
})
