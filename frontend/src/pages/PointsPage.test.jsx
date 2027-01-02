// The Points page, and the points bar on the Chores page, through the whole
// app with a fake API. The people, their roles and the actions on them are on
// People (PeoplePage.test.jsx).

import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { forgetOpenPeriod } from '../period/period'
import {
  alpInFlat,
  blockSiteData,
  findMessage,
  mockApi,
  onAComputer,
  onAPhone,
  renderApp,
  sentBodies,
} from '../test/helpers'

// Monday 7 December 2026, 00:00 in Oslo. In UTC it is still Sunday.
const weekStart = '2026-12-06T23:00:00.000Z'
// Tuesday 1 December 2026, 00:00 in Oslo.
const monthStart = '2026-11-30T23:00:00.000Z'

function pointsAnswer(period, members, since = weekStart) {
  return { body: { period, since, timeZone: 'Europe/Oslo', members } }
}

const flatMembers = [
  { id: 2, username: 'Mia', role: 'owner', points: 24 },
  { id: 1, username: 'Alp', role: 'member', points: 12 },
  { id: 3, username: 'Sam', role: 'admin', points: 0 },
]

// The last 7 days, today last, with a log on the days marked with x: '..x...x'.
function week(marks) {
  return [...marks].map((mark, index) => ({ day: `2026-12-${16 + index}`, logged: mark === 'x' }))
}

const flatStreaks = [
  { id: 1, streak: 1, longest: 3, days: week('xxx...x') },
  { id: 2, streak: 12, longest: 12, days: week('xxxxxxx') },
  { id: 3, streak: 0, longest: 0, days: week('.......') },
]

function streaksAnswer(members) {
  return { body: { timeZone: 'Europe/Oslo', members } }
}

function setUp(path, routes = {}) {
  markLogin()
  const allRoutes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/household/points?period=all': pointsAnswer('all', flatMembers, null),
    'GET /api/household/points?period=month': pointsAnswer('month', flatMembers, monthStart),
    'GET /api/household/points?period=week': pointsAnswer('week', flatMembers),
    'GET /api/household/streaks': streaksAnswer(flatStreaks),
    'GET /api/household': {
      body: {
        household: {
          id: 3,
          name: 'Flat 4B',
          timeZone: 'Europe/Oslo',
          inviteCode: null,
          members: [],
        },
      },
    },
    ...routes,
  }
  const fetchMock = mockApi(allRoutes)
  renderApp(path)
  return { routes: allRoutes, fetchMock, user: userEvent.setup() }
}

// The one list of periods, in its order, on every page.
const PERIOD_NAMES = [
  'All time',
  'This year',
  'This month',
  'Last month',
  'This week',
  'Last week',
  'Today',
  'Pick dates',
]
const periodChoice = () => screen.getByRole('combobox', { name: 'Show points for' })
const noteChoice = () => screen.getByRole('combobox', { name: 'Points of which period' })

function optionNames(select) {
  return within(select)
    .getAllByRole('option')
    .map((option) => option.textContent)
}

function rowNames() {
  return within(screen.getByRole('list', { name: 'Points' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)
}

describe('the Points page', () => {
  it('lists everyone highest first, marks you and the top, for this month at the start', async () => {
    setUp('/points')

    expect(await screen.findByText(/^Since Tuesday.*1/)).toBeInTheDocument()
    expect(periodChoice()).toHaveDisplayValue('This month')
    expect(rowNames()).toEqual([
      'M1st placeMia Top24 pts12 days in a row',
      'A2nd placeAlp (you)12 pts1 day in a row',
      'SSam0 ptsNo streak now',
    ])
  })

  it('has Points as the h1 and in the tab title, and nothing of the household itself', async () => {
    setUp('/points', { 'GET /api/auth/me': { body: { user: { ...alpInFlat, role: 'owner' } } } })

    expect(await screen.findByRole('heading', { level: 1, name: 'Points' })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Points - ChoreLog'))
    await screen.findByRole('list', { name: 'Points' })
    // The name, the roles, the actions and the invite code are on People.
    expect(screen.queryByText('Flat 4B')).not.toBeInTheDocument()
    expect(screen.queryByText('Owner')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Actions for/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Invite code' })).not.toBeInTheDocument()
  })

  it('shows the trophies at the top, and the podium on the note beside the period, hidden from screen readers', async () => {
    setUp('/points')
    await screen.findByRole('list', { name: 'Points' })

    const pictures = [...screen.getByRole('banner').querySelectorAll('img')]
    expect(pictures.map((image) => image.getAttribute('src')).join(' ')).toMatch(/points-trophies/)
    const podium = periodChoice().closest('.points-note').querySelector('.podium')
    // Mia and Alp have points, Sam has none.
    expect(podium.querySelectorAll('.step')).toHaveLength(2)
    expect(podium.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('has the past winners after the streak on a phone, and under the race on a computer', async () => {
    const order = async () => {
      setUp('/points', {
        'GET /api/household/winners': { body: { timeZone: 'Europe/Oslo', months: [] } },
      })
      await screen.findByRole('heading', { name: 'Past winners' })
      return screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    }
    onAPhone()
    expect(await order()).toEqual(['Your streak', 'Past winners'])
    cleanup()
    onAComputer()
    expect(await order()).toEqual(['Past winners', 'Your streak'])
  })

  it('goes back to the chores from the tab bar', async () => {
    const { user } = setUp('/points')

    await user.click(await screen.findByRole('link', { name: 'Chores' }))
    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })

  it('marks everyone with the top score when there is a tie', async () => {
    setUp('/points', {
      'GET /api/household/points?period=month': pointsAnswer('month', [
        { id: 1, username: 'Alp', role: 'member', points: 8 },
        { id: 2, username: 'Mia', role: 'owner', points: 8 },
      ]),
    })

    await screen.findByRole('list', { name: 'Points' })
    expect(screen.getAllByText('Top')).toHaveLength(2)
  })

  it('offers the 8 periods as a heading from big to small, with this month picked', async () => {
    setUp('/points')
    await screen.findByRole('list', { name: 'Points' })

    expect(optionNames(periodChoice())).toEqual(PERIOD_NAMES)
    expect(periodChoice()).toHaveDisplayValue('This month')
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })

  it('loads this week, this year and all time from the list', async () => {
    const { fetchMock, user } = setUp('/points', {
      // Thursday 1 January 2026, 00:00 in Oslo.
      'GET /api/household/points?period=year': pointsAnswer(
        'year',
        [{ id: 1, username: 'Alp', role: 'member', points: 400 }],
        '2025-12-31T23:00:00.000Z',
      ),
      'GET /api/household/points?period=all': pointsAnswer(
        'all',
        [
          { id: 2, username: 'Mia', role: 'owner', points: 300 },
          { id: 1, username: 'Alp', role: 'member', points: 200 },
        ],
        null,
      ),
    })
    await screen.findByRole('list', { name: 'Points' })

    // From Monday in the household's time zone.
    await user.selectOptions(periodChoice(), 'This week')
    expect(await screen.findByText(/^Since Monday.*7/)).toBeInTheDocument()

    await user.selectOptions(periodChoice(), 'This year')
    expect(await screen.findByText('400 pts')).toBeInTheDocument()
    expect(screen.getByText(/^Since Thursday.*1/)).toBeInTheDocument()

    // "All time" says it: no sentence under it.
    await user.selectOptions(periodChoice(), 'All time')
    expect(await screen.findByText('300 pts')).toBeInTheDocument()
    expect(rowNames()[0]).toMatch(/^M1st placeMia Top300 pts/)
    expect(screen.queryByText(/^Since/)).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'GET', '/api/household/points?period=year')).toHaveLength(1)
  })

  it('loads last week from the list, with its days, and the note on Chores has it too', async () => {
    const lastWeek = pointsAnswer(
      'lastWeek',
      [
        { id: 2, username: 'Mia', role: 'owner', points: 37 },
        { id: 1, username: 'Alp', role: 'member', points: 26 },
      ],
      // Monday 28 December 2026, 00:00 in Oslo.
      '2026-12-27T23:00:00.000Z',
    )
    const { user } = setUp('/points', {
      'GET /api/household/points?period=lastWeek': {
        body: { ...lastWeek.body, until: '2027-01-03T23:00:00.000Z' },
      },
    })
    await screen.findByRole('list', { name: 'Points' })

    await user.selectOptions(periodChoice(), 'Last week')

    expect(await screen.findByText('37 pts')).toBeInTheDocument()
    expect(screen.getByText(/^From Monday.*28.* to Sunday.*3/)).toBeInTheDocument()
    expect(rowNames()[0]).toMatch(/^M1st placeMia Top37 pts/)

    await user.click(screen.getByRole('link', { name: 'Chores' }))
    const note = await screen.findByRole('combobox', { name: 'Points of which period' })
    expect(note).toHaveDisplayValue('Last week')
  })

  it('loads last month from the list, with its days, also over New Year', async () => {
    vi.useFakeTimers({ now: new Date('2027-01-01T09:00:00Z'), toFake: ['Date'] })
    onTestFinished(() => vi.useRealTimers())
    const lastMonth = pointsAnswer(
      'lastMonth',
      [{ id: 2, username: 'Mia', role: 'owner', points: 0 }],
      // Tuesday 1 December 2026, 00:00 in Oslo.
      '2026-11-30T23:00:00.000Z',
    )
    const { user } = setUp('/points', {
      'GET /api/household/points?period=lastMonth': {
        body: { ...lastMonth.body, until: '2026-12-31T23:00:00.000Z' },
      },
    })
    await screen.findByRole('list', { name: 'Points' })

    await user.selectOptions(periodChoice(), 'Last month')

    expect(await screen.findByText('No points last month.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Log a chore' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Chores' }))
    const note = await screen.findByRole('combobox', { name: 'Points of which period' })
    expect(note).toHaveDisplayValue('Last month')
    expect(await screen.findByText('No points last month.')).toBeInTheDocument()
  })

  it("loads today's points from the list", async () => {
    const { fetchMock, user } = setUp('/points', {
      // Wednesday 9 December 2026, 00:00 in Oslo.
      'GET /api/household/points?period=day': pointsAnswer(
        'day',
        [
          { id: 1, username: 'Alp', role: 'member', points: 6 },
          { id: 2, username: 'Mia', role: 'owner', points: 0 },
        ],
        '2026-12-08T23:00:00.000Z',
      ),
    })
    await screen.findByRole('list', { name: 'Points' })

    await user.selectOptions(periodChoice(), 'Today')

    expect(await screen.findByText('6 pts')).toBeInTheDocument()
    expect(screen.getByText(/^On Wednesday.*9/)).toBeInTheDocument()
    expect(rowNames()[0]).toMatch(/^A1st placeAlp \(you\) Top6 pts/)
    expect(sentBodies(fetchMock, 'GET', '/api/household/points?period=day')).toHaveLength(1)
  })

  it('keeps the old points with a loading sign while another period loads', async () => {
    let answer
    const { user } = setUp('/points', {
      'GET /api/household/points?period=week': () => new Promise((resolve) => (answer = resolve)),
    })
    await screen.findByRole('list', { name: 'Points' })
    const before = rowNames()

    await user.selectOptions(periodChoice(), 'This week')

    expect(await findMessage('status', 'Loading…')).toBeInTheDocument()
    expect(rowNames()).toEqual(before)
    answer(pointsAnswer('week', [{ id: 1, username: 'Alp', role: 'member', points: 40 }]))
    expect(await screen.findByText('40 pts')).toBeInTheDocument()
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument()
  })

  it('has nobody on the podium when a period does not load', async () => {
    const { user } = setUp('/points', {
      'GET /api/household/points?period=week': { status: 503, body: { error: 'No database.' } },
    })
    await screen.findByRole('list', { name: 'Points' })
    expect(document.querySelectorAll('.podium .step')).toHaveLength(2)

    await user.selectOptions(periodChoice(), 'This week')

    expect(await findMessage('alert', 'No database.')).toBeInTheDocument()
    expect(document.querySelectorAll('.podium .step')).toHaveLength(0)
  })

  it('keeps the room of the days for all time, so the list does not jump', async () => {
    const { user } = setUp('/points')
    const days = await screen.findByText(/^Since Tuesday/)
    const place = days.parentElement
    const before = () => place.lastElementChild
    expect(before()).toBe(days)
    const { tagName, className } = before()

    await user.selectOptions(periodChoice(), 'All time')

    await waitFor(() => expect(before().textContent).toBe('\u00a0'))
    expect(before()).toHaveProperty('tagName', tagName)
    expect(before()).toHaveProperty('className', className)
  })

  it('says "1 pt" for one point', async () => {
    setUp('/points', {
      'GET /api/household/points?period=month': pointsAnswer('month', [
        { id: 1, username: 'Alp', role: 'member', points: 1 },
      ]),
    })

    expect(await screen.findByText('1 pt')).toBeInTheDocument()
  })

  it('loads the last 7 days from "Pick dates", then the days picked in the date fields', async () => {
    // The days as YYYY-MM-DD in the household's time zone (the Swedish date format), counted back on
    // the calendar from today: a day with a clock change has 23 or 25 hours.
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' })
    const [year, month, day] = today.split('-').map(Number)
    const daysAgo = (days) =>
      new Date(Date.UTC(year, month - 1, day - days)).toISOString().slice(0, 10)
    const lastSevenDays = `/api/household/points?period=range&from=${daysAgo(6)}&to=${daysAgo(0)}`
    const newYear = '/api/household/points?period=range&from=2000-01-01&to=2000-01-03'
    const { fetchMock, user } = setUp('/points', {
      [`GET ${lastSevenDays}`]: pointsAnswer('range', [
        { id: 1, username: 'Alp', role: 'member', points: 9 },
      ]),
      [`GET ${newYear}`]: {
        body: {
          period: 'range',
          // Saturday 1 Jan 2000 to the end of Monday 3 Jan 2000, in Oslo.
          since: '1999-12-31T23:00:00.000Z',
          until: '2000-01-03T23:00:00.000Z',
          timeZone: 'Europe/Oslo',
          members: [{ id: 2, username: 'Mia', role: 'owner', points: 5 }],
        },
      },
    })
    await screen.findByRole('list', { name: 'Points' })

    await user.selectOptions(periodChoice(), 'Pick dates')
    expect(await screen.findByText('9 pts')).toBeInTheDocument()

    // A last day before the first day is not sent. Nothing is wrong yet: the first day can
    // still come. Nor is a year on its way, digit by digit.
    const first = screen.getByLabelText('First day')
    const last = screen.getByLabelText('Last day')
    act(() => last.focus())
    fireEvent.change(last, { target: { value: '2000-01-03' } })
    act(() => first.focus())
    fireEvent.change(first, { target: { value: '0200-01-01' } })
    expect(screen.queryByText(/must not be|Pick days/)).not.toBeInTheDocument()
    expect(first).not.toHaveAttribute('aria-invalid')

    // Out of both fields, the line says what is wrong, until it is right.
    act(() => first.blur())
    expect(await findMessage('alert', 'Pick days from the years 2000 to 2999.')).toBeInTheDocument()
    expect(first).toHaveAttribute('aria-invalid', 'true')
    act(() => first.focus())
    fireEvent.change(first, { target: { value: '2000-01-04' } })
    act(() => first.blur())
    expect(
      await findMessage('alert', 'The first day must not be after the last day.'),
    ).toBeInTheDocument()

    fireEvent.change(first, { target: { value: '2000-01-01' } })
    expect(await screen.findByText('5 pts')).toBeInTheDocument()
    // Another year than this one says so.
    expect(screen.getByText(/^From Saturday.*1.*2000.*to Monday.*3.*2000/)).toBeInTheDocument()
    expect(last).not.toHaveAttribute('aria-invalid')
    expect(screen.queryByText('The first day must not be after the last day.')).toBeNull()
    expect(sentBodies(fetchMock, 'GET', lastSevenDays)).toHaveLength(1)
  })

  it('closes the dates with the cross, and goes back to the period picked before', async () => {
    const { routes, user } = setUp('/points')
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' })
    const from = new Date(Date.parse(today) - 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    routes[`GET /api/household/points?period=range&from=${from}&to=${today}`] = pointsAnswer(
      'range',
      [{ id: 1, username: 'Alp', role: 'member', points: 9 }],
    )
    await screen.findByRole('list', { name: 'Points' })
    // No cross before the dates are open.
    expect(screen.queryByRole('button', { name: 'Close dates' })).not.toBeInTheDocument()

    await user.selectOptions(periodChoice(), 'This week')
    await user.selectOptions(periodChoice(), 'Pick dates')
    expect(await screen.findByText('9 pts')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close dates' }))

    expect(periodChoice()).toHaveDisplayValue('This week')
    expect(await screen.findByText('24 pts')).toBeInTheDocument()
    expect(screen.queryByLabelText('First day')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Close dates' })).not.toBeInTheDocument()
    // The cross is gone: the focus is on the list of periods.
    expect(periodChoice()).toHaveFocus()
  })

  it('says so when nobody has points yet, still lists the people, and links to the chores', async () => {
    const { user } = setUp('/points', {
      'GET /api/household/points?period=month': pointsAnswer('month', [
        { id: 1, username: 'Alp', role: 'member', points: 0 },
        { id: 2, username: 'Mia', role: 'owner', points: 0 },
      ]),
    })

    expect(await screen.findByText('No points yet this month.')).toBeInTheDocument()
    // Nobody is on top with 0 points.
    expect(rowNames()[0]).toMatch(/^AAlp \(you\)0 pts/)
    expect(rowNames()[1]).toMatch(/^MMia0 pts/)
    expect(screen.queryByText('Top')).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Log a chore' }))
    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })

  it('shows the error and loads again on "Try again"', async () => {
    const { routes, user } = setUp('/points', {
      'GET /api/household/points?period=month': {
        status: 503,
        body: { error: 'The database is not available.' },
      },
    })

    expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()
    routes['GET /api/household/points?period=month'] = pointsAnswer(
      'month',
      flatMembers,
      monthStart,
    )
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('24 pts')).toBeInTheDocument()
  })

  it('says that it loads after "Try again", and keeps the focus', async () => {
    const down = { status: 503, body: { error: 'The database is not available.' } }
    let answer
    const { routes, fetchMock, user } = setUp('/points', {
      'GET /api/household/points?period=month': down,
    })
    const loads = () => sentBodies(fetchMock, 'GET', '/api/household/points?period=month').length
    await findMessage('alert', 'The database is not available.')
    routes['GET /api/household/points?period=month'] = () =>
      new Promise((resolve) => (answer = resolve))

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    const loading = screen.getByRole('button', { name: 'Loading…' })
    expect(loading).toHaveFocus()
    await user.click(loading)
    expect(loads()).toBe(2)

    // It fails again: the button is back, with the focus.
    answer(down)
    const again = await screen.findByRole('button', { name: 'Try again' })
    expect(again).toHaveFocus()

    // It works: the button is gone, and the focus is on the heading.
    await user.click(again)
    answer(pointsAnswer('month', flatMembers, monthStart))
    expect(await screen.findByText('24 pts')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Points' })).toHaveFocus()
  })
})

describe('the streaks and prizes on Points', () => {
  async function findCard() {
    const heading = await screen.findByRole('heading', { name: 'Your streak' })
    return within(heading.closest('section'))
  }

  function prizes(part) {
    return part
      .getAllByRole('listitem')
      .map((item) => item.querySelector('.sr-only').textContent)
      .map((text) => text.replace(' in a row', ''))
  }

  it('shows your streak with the last 7 days, your longest one and your prizes', async () => {
    setUp('/points', {
      'GET /api/household/streaks': streaksAnswer([
        { id: 1, streak: 2, longest: 12, days: week('xxx..xx') },
      ]),
    })

    const card = await findCard()
    expect(await card.findByText('2 days in a row')).toBeInTheDocument()
    expect(card.getByText('Longest: 12 days')).toBeInTheDocument()
    const days = within(card.getByRole('list', { name: 'The last 7 days' }))
      .getAllByRole('listitem')
      .map((item) => item.textContent)
    // Wednesday 16 to Tuesday 22 December 2026.
    expect(days).toEqual([
      'Wed: logged',
      'Thu: logged',
      'Fri: logged',
      'Sat: nothing logged',
      'Sun: nothing logged',
      'Mon: logged',
      'Tue: logged',
    ])
    expect(prizes(within(card.getByRole('list', { name: 'Prizes' })))).toEqual([
      '5 days: won',
      '10 days: won',
      '20 days: not yet',
      '50 days: not yet',
      '100 days: not yet',
      '365 days: not yet',
    ])
    expect(card.getByText('2 of 6')).toBeInTheDocument()
    // The prizes stay after a break, and the way to the next one starts again.
    expect(card.getByText('Next: 20 days')).toBeInTheDocument()
    expect(card.getByText('18 to go')).toBeInTheDocument()
  })

  it('does not say the same number twice when this streak is the longest', async () => {
    setUp('/points', {
      'GET /api/household/streaks': streaksAnswer([
        { id: 1, streak: 365, longest: 365, days: week('xxxxxxx') },
      ]),
    })

    const card = await findCard()
    expect(await card.findByText('365 days in a row')).toBeInTheDocument()
    expect(card.queryByText(/Longest/)).not.toBeInTheDocument()
    expect(card.getByText('Every prize is won.')).toBeInTheDocument()
    expect(card.queryByText(/to go/)).not.toBeInTheDocument()
  })

  it('shows the points when the streaks do not load, and loads them on "Try again"', async () => {
    const { routes, user } = setUp('/points', {
      'GET /api/household/streaks': { status: 503, body: { error: 'The database is down.' } },
    })

    expect((await findCard()).getByRole('alert')).toHaveTextContent('The database is down.')
    expect(screen.getByText('24 pts')).toBeInTheDocument()
    expect(screen.queryByText(/in a row/)).not.toBeInTheDocument()

    routes['GET /api/household/streaks'] = streaksAnswer(flatStreaks)
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('12 days in a row')).toBeInTheDocument()
  })
})

describe('Points when nothing loads', () => {
  const down = { status: 503, body: { error: 'The database is down.' } }
  const allDown = {
    'GET /api/household/points?period=month': down,
    'GET /api/household/streaks': down,
    'GET /api/household/winners': down,
  }

  it('says it once, and its "Try again" loads all of it', async () => {
    const { routes, user } = setUp('/points', allDown)

    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()
    expect(screen.getAllByText('The database is down.')).toHaveLength(1)
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument()

    routes['GET /api/household/points?period=month'] = pointsAnswer(
      'month',
      flatMembers,
      monthStart,
    )
    routes['GET /api/household/streaks'] = streaksAnswer(flatStreaks)
    delete routes['GET /api/household/winners']
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('24 pts')).toBeInTheDocument()
    expect(await screen.findByText('Longest: 3 days')).toBeInTheDocument()
    expect(await screen.findByText(/^The first one shows here/)).toBeInTheDocument()
  })

  it('shows no old error of the streak while the new try still runs', async () => {
    let answer
    const { routes, user } = setUp('/points', allDown)
    await findMessage('alert', 'The database is down.')

    routes['GET /api/household/points?period=month'] = pointsAnswer(
      'month',
      flatMembers,
      monthStart,
    )
    routes['GET /api/household/streaks'] = () => new Promise((resolve) => (answer = resolve))
    delete routes['GET /api/household/winners']
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    const card = (await screen.findByRole('heading', { name: 'Your streak' })).closest('section')
    expect(card).toHaveTextContent('Loading…')
    expect(card).not.toHaveTextContent('The database is down.')

    // It fails again: now it is the only one, so it says it in its own card.
    await act(async () => answer(down))
    expect(within(card).getByRole('alert')).toHaveTextContent('The database is down.')
    expect(within(card).getByRole('heading', { name: 'Your streak' })).toBeInTheDocument()
  })
})

describe('the sheet of a person on Points', () => {
  const miaTop = {
    body: {
      period: 'month',
      since: monthStart,
      until: null,
      timeZone: 'Europe/Oslo',
      chores: [
        { id: 10, name: 'Dishes', times: 4, points: 16 },
        { id: 11, name: 'Mop', times: 1, points: 8 },
      ],
    },
  }

  it('opens with a tap on their row: streak, prizes and top chores of the picked period', async () => {
    const { user } = setUp('/points', {
      'GET /api/household/members/2/top-chores?period=month': miaTop,
    })

    const row = await screen.findByRole('button', { name: /^Mia.*prizes and top chores/ })
    await user.click(row)

    const sheet = within(screen.getByRole('dialog', { name: 'Mia' }))
    expect(sheet.getByText('12 days in a row')).toBeInTheDocument()
    expect(sheet.getByText('2 of 6')).toBeInTheDocument()
    const chores = await sheet.findByRole('list', { name: 'Top chores' })
    expect(sheet.getByText('This month')).toBeInTheDocument()
    expect(
      within(chores)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Dishes4×4 times16 pts', 'Mop1×1 time8 pts'])

    await user.click(sheet.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(row).toHaveFocus()
  })

  it('says so when the person has no points in the period', async () => {
    const { user } = setUp('/points', {
      'GET /api/household/members/3/top-chores?period=month': {
        body: { ...miaTop.body, chores: [] },
      },
    })

    await user.click(await screen.findByRole('button', { name: /^Sam/ }))

    const sheet = within(screen.getByRole('dialog', { name: 'Sam' }))
    expect(await sheet.findByText('No points yet this month.')).toBeInTheDocument()
    expect(sheet.getByText('No streak now')).toBeInTheDocument()
  })

  it('says it when the person left meanwhile', async () => {
    const { user } = setUp('/points', {
      'GET /api/household/members/3/top-chores?period=month': {
        status: 404,
        body: { error: 'That person is not in your household.' },
      },
    })

    await user.click(await screen.findByRole('button', { name: /^Sam/ }))

    expect(await findMessage('alert', 'That person is not in your household.')).toBeInTheDocument()
  })
})

describe('the past winners', () => {
  const mia = { id: 2, username: 'Mia', isMember: true, color: 'green' }
  const alp = { id: 1, username: 'Alp', isMember: true, color: 'blue' }
  const leo = { id: 9, username: 'Leo', isMember: false, color: null }

  function winnersAnswer(months) {
    return { body: { timeZone: 'Europe/Oslo', months } }
  }

  function winnerRows() {
    return [...screen.getByRole('list', { name: 'Past winners' }).children].map(
      (row) => row.textContent,
    )
  }

  it('are the last 3 months, a tie with both, and someone who left in grey', async () => {
    // Months of 2024, so each has its year.
    setUp('/points', {
      'GET /api/household/winners': winnersAnswer([
        { month: '2024-11', points: 320, winners: [mia] },
        { month: '2024-10', points: 280, winners: [alp, mia] },
        { month: '2024-08', points: 90, winners: [leo] },
      ]),
    })

    await screen.findByText('320 pts')
    expect(winnerRows()).toEqual([
      'November 2024MMia320 pts',
      'October 2024AAlpMMia280 pts',
      'August 2024LLeo90 pts',
    ])
    expect(screen.getByText('L')).toHaveClass('bg-muted')
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
  })

  it('shows the months before on "Show more", with the focus on the first new one', async () => {
    const months = ['06', '05', '04', '03', '02'].map((month, index) => ({
      month: `2024-${month}`,
      points: 100 - index,
      winners: [mia],
    }))
    const { user } = setUp('/points', { 'GET /api/household/winners': winnersAnswer(months) })

    await screen.findByText('100 pts')
    expect(winnerRows()).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: 'Show more' }))

    expect(winnerRows()).toHaveLength(5)
    expect(screen.getByText('March 2024').closest('li')).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
  })

  it('says when the first one comes', async () => {
    setUp('/points')

    expect(
      await screen.findByText('The first one shows here when this month is over.'),
    ).toBeInTheDocument()
  })
})

describe('Points for someone who is alone', () => {
  const onlyAlp = pointsAnswer('month', [{ id: 1, username: 'Alp', role: 'owner', points: 8 }])

  function setUpAlone(routes = {}) {
    return setUp('/points', {
      'GET /api/auth/me': { body: { user: { ...alpInFlat, role: 'owner' } } },
      'GET /api/household/points?period=month': onlyAlp,
      'GET /api/household': {
        body: {
          household: { ...alpInFlat.household, inviteCode: 'ABCD2345', members: [alpInFlat] },
        },
      },
      ...routes,
    })
  }

  it('has an invitation in place of a podium of one, no "Top" and no past winners', async () => {
    const { user } = setUpAlone()

    expect(await screen.findByRole('heading', { name: 'A race needs two' })).toBeInTheDocument()
    expect(screen.getByText('8 pts')).toBeInTheDocument()
    expect(document.querySelectorAll('.podium .step')).toHaveLength(0)
    expect(screen.queryByText('Top')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Past winners' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Invite someone' }))
    const sheet = within(screen.getByRole('dialog', { name: 'Invite someone' }))
    expect(await sheet.findByText('ABCD2345')).toBeInTheDocument()
  })

  it('keeps the past winners when someone who left was one', async () => {
    const leo = { id: 9, username: 'Leo', isMember: false, color: null }
    setUpAlone({
      'GET /api/household/winners': {
        body: {
          timeZone: 'Europe/Oslo',
          months: [{ month: '2024-11', points: 32, winners: [leo] }],
        },
      },
    })

    expect(await screen.findByText('32 pts')).toBeInTheDocument()
  })
})

describe('the period that was picked last', () => {
  // Away to People and back by the tabs, like on the next visit.
  async function visitAgain(user, tab = 'Points') {
    await user.click(screen.getByRole('link', { name: 'People' }))
    await screen.findByRole('heading', { level: 1, name: 'People' })
    await user.click(screen.getByRole('link', { name: tab }))
  }

  it('is picked again on the next visit', async () => {
    const { user } = setUp('/points')
    await screen.findByRole('list', { name: 'Points' })

    await user.selectOptions(periodChoice(), 'This week')
    await visitAgain(user)
    await screen.findByRole('list', { name: 'Points' })

    expect(periodChoice()).toHaveDisplayValue('This week')
  })

  it('is one pick for the Points page and the note on Chores, both ways', async () => {
    const { user } = setUp('/points', {
      'GET /api/household/points?period=day': pointsAnswer('day', flatMembers),
    })
    await screen.findByRole('list', { name: 'Points' })

    await user.selectOptions(periodChoice(), 'This week')
    await visitAgain(user, 'Chores')
    await screen.findByRole('region', { name: 'Points of everyone' })
    expect(noteChoice()).toHaveDisplayValue('This week')

    await user.selectOptions(noteChoice(), 'Today')
    await user.click(screen.getByRole('link', { name: 'Points' }))
    await screen.findByRole('list', { name: 'Points' })
    expect(periodChoice()).toHaveDisplayValue('Today')
  })

  it('is not a range of days: the period before it is picked again', async () => {
    const { routes, user } = setUp('/points')
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' })
    const from = new Date(Date.parse(today) - 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    routes[`GET /api/household/points?period=range&from=${from}&to=${today}`] = pointsAnswer(
      'range',
      flatMembers,
    )
    await screen.findByRole('list', { name: 'Points' })

    await user.selectOptions(periodChoice(), 'This week')
    await user.selectOptions(periodChoice(), 'Pick dates')
    expect(periodChoice()).toHaveDisplayValue('Pick dates')
    await visitAgain(user)
    await screen.findByRole('list', { name: 'Points' })

    expect(periodChoice()).toHaveDisplayValue('This week')
  })

  it('keeps last month only while the app is open: then the pick before it is back', async () => {
    const { routes, user } = setUp('/points')
    routes['GET /api/household/points?period=lastMonth'] = pointsAnswer('lastMonth', flatMembers)
    await screen.findByRole('list', { name: 'Points' })
    await user.selectOptions(periodChoice(), 'This week')
    await user.selectOptions(periodChoice(), 'Last month')

    await visitAgain(user, 'Chores')
    await screen.findByRole('region', { name: 'Points of everyone' })
    expect(noteChoice()).toHaveDisplayValue('Last month')

    // A reload starts the app anew.
    cleanup()
    forgetOpenPeriod()
    setUp('/')
    await screen.findByRole('region', { name: 'Points of everyone' })
    expect(noteChoice()).toHaveDisplayValue('This week')
  })

  it('opens on this month when an older version of the app kept last month', async () => {
    localStorage.setItem('chorelog.pointsPeriod', JSON.stringify({ 1: 'lastMonth' }))
    setUp('/points')
    await screen.findByRole('list', { name: 'Points' })

    expect(periodChoice()).toHaveDisplayValue('This month')
  })

  it('is only for the person who picked it', async () => {
    localStorage.setItem('chorelog.pointsPeriod', JSON.stringify({ 2: 'week' }))
    setUp('/points')
    await screen.findByRole('list', { name: 'Points' })

    expect(periodChoice()).toHaveDisplayValue('This month')
  })

  it('gives way to the period in the address', async () => {
    localStorage.setItem('chorelog.pointsPeriod', JSON.stringify({ 1: 'week' }))
    setUp('/points?period=all')
    await screen.findByRole('list', { name: 'Points' })

    expect(periodChoice()).toHaveDisplayValue('All time')
  })

  it('still lets you pick a period when the browser blocks site data', async () => {
    const { user } = setUp('/points')
    await screen.findByRole('list', { name: 'Points' })
    blockSiteData()

    await user.selectOptions(periodChoice(), 'This week')

    expect(await screen.findByText(/^Since Monday.*7/)).toBeInTheDocument()
    expect(periodChoice()).toHaveDisplayValue('This week')
  })
})

describe('the points note on the Chores page', () => {
  const findNote = () => screen.findByRole('region', { name: 'Points of everyone' })
  const periodChoice = noteChoice

  it("shows this month's share of everyone with points, and opens the Points page", async () => {
    const { user } = setUp('/')

    const note = await findNote()
    expect(periodChoice()).toHaveDisplayValue('This month')
    expect(note).toHaveTextContent('Mia 24')
    expect(note).toHaveTextContent('Alp (you) 12')
    expect(note).not.toHaveTextContent('Sam')

    await user.click(screen.getByRole('link', { name: 'See all points' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Points' })).toHaveFocus()
    expect(screen.getByRole('list', { name: 'Points' })).toBeInTheDocument()
  })

  const noPoints = pointsAnswer('month', [{ id: 1, username: 'Alp', role: 'member', points: 0 }])

  it('says so when nobody has points this month', async () => {
    setUp('/', { 'GET /api/household/points?period=month': noPoints })

    expect(await findNote()).toHaveTextContent(/No points yet\.$/)
  })

  it('shows another period, and opens on it the next time', async () => {
    const { user } = setUp('/', {
      'GET /api/household/points?period=week': pointsAnswer('week', [
        { id: 1, username: 'Alp', role: 'member', points: 3 },
      ]),
    })
    await findNote()

    await user.selectOptions(periodChoice(), 'This week')
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Points of everyone' })).toHaveTextContent(
        'Alp (you) 3',
      ),
    )

    await user.click(screen.getByRole('link', { name: 'People' }))
    await screen.findByRole('heading', { level: 1, name: 'People' })
    await user.click(screen.getByRole('link', { name: 'Chores' }))
    expect(await findNote()).toHaveTextContent('Alp (you) 3')
    expect(periodChoice()).toHaveDisplayValue('This week')
  })

  it("offers the same periods from big to small, with no dates, and shows today's points", async () => {
    const { user } = setUp('/', {
      'GET /api/household/points?period=day': pointsAnswer('day', [
        { id: 1, username: 'Alp', role: 'member', points: 4 },
        { id: 2, username: 'Mia', role: 'owner', points: 0 },
      ]),
    })
    await findNote()

    // It has no room for the date fields.
    expect(optionNames(periodChoice())).toEqual(PERIOD_NAMES.slice(0, -1))
    await user.selectOptions(periodChoice(), 'Today')

    await waitFor(() => expect(periodChoice()).toHaveDisplayValue('Today'))
    const note = await findNote()
    await waitFor(() => expect(note).toHaveTextContent('Alp (you) 4'))
    expect(note).not.toHaveTextContent('Mia')
  })
})
