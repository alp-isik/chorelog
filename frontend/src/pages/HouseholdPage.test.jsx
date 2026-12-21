// The points on the Household page, and the points bar on the tasks page,
// through the whole app with a fake API. The roles, the actions and the rest
// of the Household page are in src/household/household.test.jsx.

import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { saveToken } from '../api'
import {
  alpInFlat,
  blockSiteData,
  findMessage,
  mockApi,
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

const dishes = {
  id: 10,
  name: 'Dishes',
  basePoints: 2,
  priority: 'medium',
  hasOptions: false,
  requiresComment: false,
  category: null,
  options: [],
}

function setUp(path, routes = {}) {
  saveToken('tok')
  const allRoutes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/group/points?period=all': pointsAnswer('all', flatMembers, null),
    'GET /api/group/points?period=month': pointsAnswer('month', flatMembers, monthStart),
    'GET /api/group/points?period=week': pointsAnswer('week', flatMembers),
    'GET /api/group': {
      body: {
        group: { id: 3, name: 'Flat 4B', timeZone: 'Europe/Oslo', inviteCode: null, members: [] },
      },
    },
    ...routes,
  }
  const fetchMock = mockApi(allRoutes)
  renderApp(path)
  return { routes: allRoutes, fetchMock, user: userEvent.setup() }
}

function rowNames() {
  return within(screen.getByRole('list', { name: 'Points' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)
}

describe('points on the Household page', () => {
  it('lists everyone highest first with their role, marks you and the top, for all time at the start', async () => {
    setUp('/household')

    expect(await screen.findByText('Every log so far.')).toBeInTheDocument()
    expect(rowNames()).toEqual([
      'M1st placeMiaTopOwner24 pts',
      'A2nd placeAlp (you)Member12 pts',
      'SSamAdmin0 pts',
    ])
    // Each name shows once on the page.
    expect(screen.getAllByText('Sam')).toHaveLength(1)
  })

  it('starts with the household name as the h1 and the time zone, and names the tab after it', async () => {
    setUp('/household')

    expect(await screen.findByRole('heading', { level: 1, name: 'Flat 4B' })).toBeInTheDocument()
    expect(screen.getByText('Week resets Monday, Oslo time')).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Flat 4B - Household - ChoreLog'))
  })

  it('shows the fridge at the top, and the podium in the row of the Points heading, hidden from screen readers', async () => {
    setUp('/household')
    await screen.findByRole('list', { name: 'Points' })

    const pictures = [...screen.getByRole('banner').querySelectorAll('img')]
    expect(pictures.map((image) => image.getAttribute('src')).join(' ')).toMatch(/household-fridge/)
    const row = screen.getByRole('heading', { level: 2, name: 'Points' }).closest('.flex')
    const podium = row.querySelector('.podium')
    // Mia and Alp have points, Sam has none.
    expect(podium.querySelectorAll('.step')).toHaveLength(2)
    expect(podium.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('goes back to the chores from the tab bar', async () => {
    const { user } = setUp('/household')

    await user.click(await screen.findByRole('link', { name: 'Chores' }))
    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })

  it('marks everyone with the top score when there is a tie', async () => {
    setUp('/household', {
      'GET /api/group/points?period=all': pointsAnswer('all', [
        { id: 1, username: 'Alp', role: 'member', points: 8 },
        { id: 2, username: 'Mia', role: 'owner', points: 8 },
      ]),
    })

    await screen.findByRole('list', { name: 'Points' })
    expect(screen.getAllByText('Top')).toHaveLength(2)
  })

  it('lists the periods from big to small, with All picked and Dates as a calendar with a tooltip', async () => {
    setUp('/household')
    await screen.findByRole('list', { name: 'Points' })

    const group = screen.getByRole('group', { name: 'Show points for' })
    const radios = within(group).getAllByRole('radio')
    expect(radios.map((radio) => radio.labels[0].textContent)).toEqual([
      'All',
      'Month',
      'Week',
      'Today',
      'Dates',
    ])
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked()
    const dates = screen.getByRole('radio', { name: 'Dates' }).labels[0]
    expect(dates).toHaveAttribute('title', 'Dates')
    expect(dates.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('loads this month, this week and all time from the tabs', async () => {
    const { fetchMock, user } = setUp('/household', {
      'GET /api/group/points?period=month': pointsAnswer('month', [
        { id: 1, username: 'Alp', role: 'member', points: 40 },
        { id: 2, username: 'Mia', role: 'owner', points: 30 },
      ]),
      'GET /api/group/points?period=all': pointsAnswer(
        'all',
        [
          { id: 2, username: 'Mia', role: 'owner', points: 300 },
          { id: 1, username: 'Alp', role: 'member', points: 200 },
        ],
        null,
      ),
    })
    await screen.findByRole('list', { name: 'Points' })

    await user.click(screen.getByRole('radio', { name: 'Month' }))
    expect(await screen.findByText('40 pts')).toBeInTheDocument()
    expect(rowNames()[0]).toBe('A1st placeAlp (you)TopMember40 pts')

    // From Monday in the household's time zone.
    await user.click(screen.getByRole('radio', { name: 'Week' }))
    expect(await screen.findByText(/^Since Monday.*7/)).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'All' }))
    expect(await screen.findByText('Every log so far.')).toBeInTheDocument()
    expect(rowNames()[0]).toBe('M1st placeMiaTopOwner300 pts')
    expect(sentBodies(fetchMock, 'GET', '/api/group/points?period=month')).toHaveLength(1)
  })

  it("loads today's points from the Today tab", async () => {
    const { fetchMock, user } = setUp('/household', {
      // Wednesday 9 December 2026, 00:00 in Oslo.
      'GET /api/group/points?period=day': pointsAnswer(
        'day',
        [
          { id: 1, username: 'Alp', role: 'member', points: 6 },
          { id: 2, username: 'Mia', role: 'owner', points: 0 },
        ],
        '2026-12-08T23:00:00.000Z',
      ),
    })
    await screen.findByRole('list', { name: 'Points' })

    await user.click(screen.getByRole('radio', { name: 'Today' }))

    expect(await screen.findByText('6 pts')).toBeInTheDocument()
    expect(screen.getByText(/^On Wednesday.*9/)).toBeInTheDocument()
    expect(rowNames()[0]).toBe('A1st placeAlp (you)TopMember6 pts')
    expect(sentBodies(fetchMock, 'GET', '/api/group/points?period=day')).toHaveLength(1)
  })

  it('keeps the old points with a loading sign while another period loads', async () => {
    let answer
    const { user } = setUp('/household', {
      'GET /api/group/points?period=month': () => new Promise((resolve) => (answer = resolve)),
    })
    await screen.findByRole('list', { name: 'Points' })
    const before = rowNames()

    await user.click(screen.getByRole('radio', { name: 'Month' }))

    expect(await findMessage('status', 'Loading…')).toBeInTheDocument()
    expect(rowNames()).toEqual(before)
    answer(pointsAnswer('month', [{ id: 1, username: 'Alp', role: 'member', points: 40 }]))
    expect(await screen.findByText('40 pts')).toBeInTheDocument()
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument()
  })

  it('loads the last 7 days from the Dates tab, then the days picked in the date fields', async () => {
    // The days as YYYY-MM-DD in the household's time zone (the Swedish date format), counted back on
    // the calendar from today: a day with a clock change has 23 or 25 hours.
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' })
    const [year, month, day] = today.split('-').map(Number)
    const daysAgo = (days) =>
      new Date(Date.UTC(year, month - 1, day - days)).toISOString().slice(0, 10)
    const lastSevenDays = `/api/group/points?period=range&from=${daysAgo(6)}&to=${daysAgo(0)}`
    const newYear = '/api/group/points?period=range&from=2000-01-01&to=2000-01-03'
    const { fetchMock, user } = setUp('/household', {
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

    await user.click(screen.getByRole('radio', { name: 'Dates' }))
    expect(await screen.findByText('9 pts')).toBeInTheDocument()

    // A last day before the first day is not sent, and the field says why.
    fireEvent.change(screen.getByLabelText('Last day'), { target: { value: '2000-01-03' } })
    expect(
      await findMessage('alert', 'The first day must not be after the last day.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Last day')).toHaveAttribute('aria-invalid', 'true')

    // A year on its way, digit by digit, is not sent either.
    fireEvent.change(screen.getByLabelText('First day'), { target: { value: '0200-01-01' } })
    expect(await findMessage('alert', 'Pick days from the years 2000 to 2999.')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('First day'), { target: { value: '20261-01-01' } })
    expect(await findMessage('alert', 'Pick days from the years 2000 to 2999.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('First day'), { target: { value: '2000-01-01' } })
    expect(await screen.findByText('5 pts')).toBeInTheDocument()
    expect(screen.getByText(/^From Saturday.*1.*to Monday.*3/)).toBeInTheDocument()
    expect(screen.getByLabelText('Last day')).not.toHaveAttribute('aria-invalid')
    expect(sentBodies(fetchMock, 'GET', lastSevenDays)).toHaveLength(1)
  })

  it('says so when nobody has points yet, still lists the people, and links to the chores', async () => {
    const { user } = setUp('/household', {
      'GET /api/group/points?period=all': pointsAnswer('all', [
        { id: 1, username: 'Alp', role: 'member', points: 0 },
        { id: 2, username: 'Mia', role: 'owner', points: 0 },
      ]),
    })

    expect(await screen.findByText(/No points yet\./)).toBeInTheDocument()
    // Nobody is on top with 0 points.
    expect(rowNames()).toEqual(['AAlp (you)Member0 pts', 'MMiaOwner0 pts'])

    await user.click(screen.getByRole('link', { name: 'Log a chore' }))
    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })

  it('shows the error and loads again on "Try again"', async () => {
    const { routes, user } = setUp('/household', {
      'GET /api/group/points?period=all': {
        status: 503,
        body: { error: 'The database is not available.' },
      },
    })

    expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()
    routes['GET /api/group/points?period=all'] = pointsAnswer('all', flatMembers, null)
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('24 pts')).toBeInTheDocument()
  })
})

describe('the period that was picked last', () => {
  const picked = (name) => screen.getByRole('radio', { name })

  // Away to the profile and back by the tabs, like on the next visit.
  async function visitAgain(user) {
    await user.click(screen.getByRole('link', { name: 'Profile' }))
    await screen.findByRole('heading', { level: 1, name: 'Alp' })
    await user.click(screen.getByRole('link', { name: 'Household' }))
    await screen.findByRole('list', { name: 'Points' })
  }

  it('is picked again on the next visit', async () => {
    const { user } = setUp('/household')
    await screen.findByRole('list', { name: 'Points' })

    await user.click(picked('Month'))
    await visitAgain(user)

    expect(picked('Month')).toBeChecked()
  })

  it('is not a range of days: the period before it is picked again', async () => {
    const { routes, user } = setUp('/household')
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' })
    const from = new Date(Date.parse(today) - 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    routes[`GET /api/group/points?period=range&from=${from}&to=${today}`] = pointsAnswer(
      'range',
      flatMembers,
    )
    await screen.findByRole('list', { name: 'Points' })

    await user.click(picked('Week'))
    await user.click(picked('Dates'))
    expect(picked('Dates')).toBeChecked()
    await visitAgain(user)

    expect(picked('Week')).toBeChecked()
  })

  it('is only for the person who picked it', async () => {
    localStorage.setItem('chorelog.period', JSON.stringify({ 2: 'week' }))
    setUp('/household')
    await screen.findByRole('list', { name: 'Points' })

    expect(picked('All')).toBeChecked()
  })

  it('gives way to the period in the address', async () => {
    localStorage.setItem('chorelog.period', JSON.stringify({ 1: 'week' }))
    setUp('/household?period=month')
    await screen.findByRole('list', { name: 'Points' })

    expect(picked('Month')).toBeChecked()
  })

  it('still lets you pick a period when the browser blocks site data', async () => {
    const { user } = setUp('/household')
    await screen.findByRole('list', { name: 'Points' })
    blockSiteData()

    await user.click(picked('Month'))

    expect(await screen.findByText(/^Since Tuesday.*1/)).toBeInTheDocument()
    expect(picked('Month')).toBeChecked()
  })
})

describe('a part of the Household page that fails to load', () => {
  const admin = { ...alpInFlat, role: 'admin' }
  const flatWithCode = {
    body: {
      group: {
        id: 3,
        name: 'Flat 4B',
        timeZone: 'Europe/Oslo',
        inviteCode: 'ABCD2345',
        members: [],
      },
    },
  }

  it('keeps the invite code and the name when the points fail', async () => {
    setUp('/household', {
      'GET /api/auth/me': { body: { user: admin } },
      'GET /api/group': flatWithCode,
      'GET /api/group/points?period=all': {
        status: 503,
        body: { error: 'The database is not available.' },
      },
    })

    expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()
    expect(await screen.findByText('ABCD2345')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Flat 4B' })).toBeInTheDocument()
  })

  it('keeps the points when the invite code fails', async () => {
    setUp('/household', {
      'GET /api/auth/me': { body: { user: admin } },
      'GET /api/group': { status: 503, body: { error: 'The database is not available.' } },
    })

    expect(
      await findMessage('alert', 'The invite code did not load. The database is not available.'),
    ).toBeInTheDocument()
    expect(rowNames()).toEqual([
      'M1st placeMiaTopOwner24 pts',
      'A2nd placeAlp (you)Member12 pts',
      'SSamAdmin0 pts',
    ])
    expect(screen.queryByRole('heading', { name: 'Invite code' })).not.toBeInTheDocument()
  })
})

describe('the points note on the Chores page', () => {
  const findNote = () => screen.findByRole('region', { name: 'Points of everyone' })
  const periodChoice = () => screen.getByRole('combobox', { name: 'Points of which period' })

  it("shows this month's share of everyone with points, and opens the Household page", async () => {
    const { user } = setUp('/')

    const note = await findNote()
    expect(periodChoice()).toHaveDisplayValue('Points this month')
    expect(note).toHaveTextContent('Mia 24')
    expect(note).toHaveTextContent('You 12')
    expect(note).not.toHaveTextContent('Sam')

    await user.click(screen.getByRole('link', { name: 'See all points' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Flat 4B' })).toHaveFocus()
    expect(screen.getByRole('heading', { level: 2, name: 'Points' })).toBeInTheDocument()
  })

  it('says so when nobody has points this month', async () => {
    setUp('/', {
      'GET /api/group/points?period=month': pointsAnswer('month', [
        { id: 1, username: 'Alp', role: 'member', points: 0 },
      ]),
    })

    expect(await findNote()).toHaveTextContent('No points yet this month.')
  })

  it('shows another period, and opens on it the next time', async () => {
    const { user } = setUp('/', {
      'GET /api/group/points?period=week': pointsAnswer('week', [
        { id: 1, username: 'Alp', role: 'member', points: 3 },
      ]),
    })
    await findNote()

    await user.selectOptions(periodChoice(), 'Points this week')
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Points of everyone' })).toHaveTextContent('You 3'),
    )

    await user.click(screen.getByRole('link', { name: 'Profile' }))
    await screen.findByRole('heading', { level: 1, name: 'Alp' })
    await user.click(screen.getByRole('link', { name: 'Chores' }))
    expect(await findNote()).toHaveTextContent('You 3')
    expect(periodChoice()).toHaveDisplayValue('Points this week')
  })

  it("offers the periods from big to small, and shows today's points", async () => {
    const { user } = setUp('/', {
      'GET /api/group/points?period=day': pointsAnswer('day', [
        { id: 1, username: 'Alp', role: 'member', points: 4 },
        { id: 2, username: 'Mia', role: 'owner', points: 0 },
      ]),
    })
    await findNote()

    expect(
      within(periodChoice())
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Points of all time', 'Points this month', 'Points this week', 'Points today'])
    await user.selectOptions(periodChoice(), 'Points today')

    await waitFor(() => expect(periodChoice()).toHaveDisplayValue('Points today'))
    const note = await findNote()
    await waitFor(() => expect(note).toHaveTextContent('You 4'))
    expect(note).not.toHaveTextContent('Mia')
  })

  it('loads the points again after a log', async () => {
    const { fetchMock, user } = setUp('/', {
      'GET /api/tasks': { body: { tasks: [dishes] } },
      'POST /api/tasks/10/complete': {
        status: 201,
        body: {
          completion: {
            id: 99,
            task: dishes,
            pointsEarned: 4,
            completedAt: new Date().toISOString(),
          },
        },
      },
    })
    await findNote()
    const loadsBefore = sentBodies(fetchMock, 'GET', '/api/group/points?period=month').length

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))

    await waitFor(() =>
      expect(sentBodies(fetchMock, 'GET', '/api/group/points?period=month').length).toBe(
        loadsBefore + 1,
      ),
    )
  })
})
