// The How often page through the whole app with a fake API: how often each chore
// was done in a period, by everyone or by one person, the way to a chore's page
// and the way back.

import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

// This week so far, with Alp (1), Mia (2) and Leo (3) in the household: Dishes
// 5, Make dinner 3, Vacuum 1. 8 the week before. Person 9 left the household.
const weekStats = {
  period: 'week',
  since: '2026-12-13T23:00:00.000Z',
  until: null,
  timeZone: 'Europe/Oslo',
  previous: { since: '2026-12-06T23:00:00.000Z', until: '2026-12-11T09:00:00.000Z', times: 8 },
  chores: [
    {
      id: 10,
      name: 'Dishes',
      times: 5,
      people: [
        { id: 1, times: 4 },
        { id: 2, times: 1 },
      ],
    },
    {
      id: 18,
      name: 'Make dinner',
      times: 3,
      people: [
        { id: 2, times: 2 },
        { id: 9, times: 1 },
      ],
    },
    { id: 12, name: 'Vacuum', times: 1, people: [{ id: 1, times: 1 }] },
  ],
}
const allStats = { ...weekStats, period: 'all', since: null, previous: null }
const monthStats = { ...weekStats, period: 'month', chores: [weekStats.chores[0]] }

const members = [
  { id: 1, username: 'Alp', role: 'member' },
  { id: 2, username: 'Mia', role: 'owner' },
  { id: 3, username: 'Leo', role: 'member' },
]

function setUp({ path = '/history/how-often?period=week', routes = {} } = {}) {
  markLogin()
  const allRoutes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/group': { body: { group: { ...alpInFlat.group, inviteCode: null, members } } },
    'GET /api/stats?period=all': { body: allStats },
    'GET /api/stats?period=month': { body: monthStats },
    'GET /api/stats?period=week': { body: weekStats },
    'GET /api/completions/page?userId=2': { body: { completions: [], next: null } },
    ...routes,
  }
  const fetchMock = mockApi(allRoutes)
  renderApp(path)
  return { routes: allRoutes, fetchMock, user: userEvent.setup() }
}

const findPeriod = () => screen.findByRole('combobox', { name: 'Show history for' })
const findPerson = (name) => screen.findByRole('radio', { name })

// What a screen reader says for each row.
function rowNames() {
  return within(screen.getByRole('main'))
    .getAllByRole('listitem')
    .map((row) => row.textContent.replace(/\d+×/, ' '))
}

describe('how often', () => {
  it('has the h1, a way back, the History tab open, and the periods from big to small with all time picked', async () => {
    setUp({ path: '/history/how-often' })

    const period = await findPeriod()
    expect(screen.getByRole('heading', { level: 1, name: 'How often' })).toBeInTheDocument()
    expect(document.title).toBe('How often - ChoreLog')
    expect(screen.getByRole('link', { name: 'Back to History' })).toHaveAttribute(
      'href',
      '/history',
    )
    const bar = within(screen.getByRole('navigation', { name: 'Main' }))
    expect(bar.getByRole('link', { name: 'History' })).toHaveAttribute('aria-current', 'page')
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
    expect(period).toHaveDisplayValue('All time')
  })

  it('opens on the period that was picked last', async () => {
    const { user } = setUp({ path: '/history/how-often' })
    await user.selectOptions(await findPeriod(), 'This week')

    await user.click(screen.getByRole('link', { name: 'Back to History' }))
    await user.click(await screen.findByRole('link', { name: 'See how often' }))

    expect(await findPeriod()).toHaveDisplayValue('This week')
  })

  it('lists each chore most first, with who did it, and the total beside the period before', async () => {
    setUp()

    // One line under the period: the days, the total and the period before.
    expect(
      await screen.findByText(
        /^Since Monday.* 9 chores done\. 1 more than the same part of last week\.$/,
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('5×')).toBeInTheDocument()
    expect(rowNames()).toEqual([
      'Dishes 5 times: You 4, Mia 1',
      'Make dinner 3 times: Mia 2, someone who left 1',
      'Vacuum 1 time: You 1',
    ])
  })

  it('loads another period from the list, with no comparison for all time', async () => {
    const { fetchMock, user } = setUp({
      routes: {
        'GET /api/stats?period=all': { body: { ...allStats, chores: [weekStats.chores[2]] } },
      },
    })
    await screen.findByText(/\b9 chores done\./)

    await user.selectOptions(await findPeriod(), 'All time')

    expect(await screen.findByText(/\b1 chore done\./)).toBeInTheDocument()
    expect(rowNames()).toEqual(['Vacuum 1 time: You 1'])
    expect(screen.queryByText(/ than /)).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'GET', '/api/stats?period=all')).toHaveLength(1)
  })

  it('keeps the old numbers with a loading sign while another period loads', async () => {
    let answer
    const { user } = setUp({
      routes: { 'GET /api/stats?period=month': () => new Promise((resolve) => (answer = resolve)) },
    })
    await screen.findByText(/\b9 chores done\./)

    await user.selectOptions(await findPeriod(), 'This month')

    expect(await findMessage('status', 'Loading…')).toBeInTheDocument()
    expect(screen.getByText(/\b9 chores done\./)).toBeInTheDocument()
    answer({ body: monthStats })
    expect(await screen.findByText(/\b5 chores done\./)).toBeInTheDocument()
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument()
  })

  it('shows today, compared with the same part of yesterday', async () => {
    const { user } = setUp({
      routes: {
        'GET /api/stats?period=day': {
          body: {
            ...weekStats,
            period: 'day',
            // Wednesday 16 December 2026 in Oslo, up to 10:00.
            since: '2026-12-15T23:00:00.000Z',
            previous: {
              since: '2026-12-14T23:00:00.000Z',
              until: '2026-12-15T09:00:00.000Z',
              times: 2,
            },
            chores: [weekStats.chores[0]],
          },
        },
      },
    })
    await screen.findByText(/\b9 chores done\./)

    await user.selectOptions(await findPeriod(), 'Today')

    expect(await screen.findByText(/\b5 chores done\./)).toBeInTheDocument()
    expect(screen.getByText(/ 3 more than the same part of yesterday\.$/)).toBeInTheDocument()
    expect(rowNames()).toEqual(['Dishes 5 times: You 4, Mia 1'])
  })

  it('says so when nobody logged a chore today', async () => {
    const { user } = setUp({
      routes: {
        'GET /api/stats?period=day': {
          body: { ...weekStats, period: 'day', previous: null, chores: [] },
        },
      },
    })
    await screen.findByText(/\b9 chores done\./)

    await user.selectOptions(await findPeriod(), 'Today')

    expect(await screen.findByText('Nothing logged yet today.')).toBeInTheDocument()
  })

  it('compares a range of days with as many days before it', async () => {
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' })
    const [year, month, day] = today.split('-').map(Number)
    const dayKey = (days) =>
      new Date(Date.UTC(year, month - 1, day - days)).toISOString().slice(0, 10)
    const path = `/api/stats?period=range&from=${dayKey(6)}&to=${dayKey(0)}`
    const rangeStats = {
      ...weekStats,
      period: 'range',
      since: '2026-12-11T23:00:00.000Z',
      until: '2026-12-18T23:00:00.000Z',
      previous: { ...weekStats.previous, times: 10 },
    }
    const { user } = setUp({ routes: { [`GET ${path}`]: { body: rangeStats } } })

    await user.selectOptions(await findPeriod(), 'Pick dates')

    expect(await screen.findByText(/ 1 fewer than the 7 days before\.$/)).toBeInTheDocument()
    expect(screen.getByLabelText('First day')).toHaveValue(dayKey(6))
    expect(screen.getByLabelText('Last day')).toHaveValue(dayKey(0))
  })

  it('says so when nothing was logged in the period, and links to the chores', async () => {
    const { user } = setUp({
      routes: { 'GET /api/stats?period=week': { body: { ...weekStats, chores: [] } } },
    })

    expect(await screen.findByText('Nothing logged yet this week.')).toBeInTheDocument()
    expect(screen.queryByText(/chores done/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Log a chore' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Chores' })).toBeInTheDocument()
  })

  it('shows the error and loads again on "Try again"', async () => {
    const { routes, user } = setUp({
      routes: {
        'GET /api/stats?period=week': {
          status: 503,
          body: { error: 'The database is not available.' },
        },
      },
    })

    expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()
    routes['GET /api/stats?period=week'] = { body: weekStats }
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText(/\b9 chores done\./)).toBeInTheDocument()
  })
})

describe('the choice of a person', () => {
  it('offers everyone, you and the others, and one tap shows what one person did, most first', async () => {
    const { user } = setUp()

    const group = within(await screen.findByRole('group', { name: 'Show chores of' }))
    // The mark over a name is only for the eye.
    const names = ['Everyone', 'You', 'Mia', 'Leo']
    expect(group.getAllByRole('radio')).toEqual(
      names.map((name) => group.getByRole('radio', { name })),
    )
    expect(group.getByRole('radio', { name: 'Everyone' })).toBeChecked()

    await user.click(group.getByRole('radio', { name: 'Mia' }))

    expect(screen.getByText(/\b3 chores done\./)).toBeInTheDocument()
    expect(rowNames()).toEqual(['Make dinner 2 times', 'Dishes 1 time'])
    // The period before is counted for everyone only.
    expect(screen.queryByText(/ than /)).not.toBeInTheDocument()
    expect(group.getByRole('radio', { name: 'Mia' })).toHaveFocus()
  })

  it('keeps the person when the period changes, and the period when the person changes', async () => {
    const { user } = setUp({ path: '/history/how-often' })

    await user.click(await findPerson('Mia'))
    await user.selectOptions(await findPeriod(), 'This month')
    await waitFor(() => expect(rowNames()).toEqual(['Dishes 1 time']))
    expect(await findPerson('Mia')).toBeChecked()

    await user.click(await findPerson('You'))
    expect(rowNames()).toEqual(['Dishes 4 times'])
    expect(await findPeriod()).toHaveDisplayValue('This month')
  })

  it('takes the person along from History, and the new pick back to it', async () => {
    const { user } = setUp({ path: '/history?person=2&chart=all' })

    await user.click(await screen.findByRole('link', { name: 'See how often' }))
    expect(await findPerson('Mia')).toBeChecked()
    await user.click(await findPerson('Everyone'))
    await user.click(screen.getByRole('link', { name: 'Back to History' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'History' })).toHaveFocus()
    expect(await findMessage('status', 'Logs of everyone')).toBeInTheDocument()
  })

  it('shows everyone for a person who is not in the household', async () => {
    setUp({ path: '/history/how-often?period=week&person=9' })

    expect(await findPerson('Everyone')).toBeChecked()
    expect(await screen.findByText(/\b9 chores done\./)).toBeInTheDocument()
  })

  it('says so when a person has no chores in the period, with a way to log only for you', async () => {
    const { user } = setUp({
      routes: {
        'GET /api/stats?period=month': {
          body: { ...monthStats, chores: [weekStats.chores[1]] },
        },
      },
    })

    await user.click(await findPerson('Leo'))
    expect(screen.getByText('Leo has no chores this week.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Log a chore' })).not.toBeInTheDocument()

    await user.click(await findPerson('You'))
    await user.selectOptions(await findPeriod(), 'This month')
    expect(await screen.findByText('You have no chores this month.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log a chore' })).toBeInTheDocument()
  })
})

describe('the page of a chore', () => {
  const dishesStats = {
    chore: { id: 10, name: 'Dishes', isActive: true, category: null },
    period: 'month',
    since: '2026-11-30T23:00:00.000Z',
    until: null,
    timeZone: 'Europe/Oslo',
    times: 1,
    people: [
      {
        id: 2,
        username: 'Mia',
        isMember: true,
        lastLoggedAt: '2026-12-18T10:00:00.000Z',
        times: 1,
      },
    ],
    options: [],
    days: [{ day: '2026-12-18', people: [{ id: 2, times: 1 }] }],
  }
  const choreRoutes = {
    'GET /api/stats/chores/10?period=month': { body: dishesStats },
    'GET /api/stats/chores/10?period=week': { body: { ...dishesStats, period: 'week' } },
    'GET /api/tasks/10/completions?period=month': { body: { completions: [], next: null } },
    'GET /api/tasks/10/completions?period=week': { body: { completions: [], next: null } },
    'GET /api/tasks/10/completions?period=day': { body: { completions: [], next: null } },
  }

  it('a row opens the page of the chore with the picked period, and back keeps it and the person', async () => {
    const { user } = setUp({ routes: choreRoutes })
    await user.selectOptions(await findPeriod(), 'This month')
    await user.click(await findPerson('Mia'))

    await user.click(await screen.findByRole('link', { name: /^Dishes ?1 time/ }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Dishes' })).toHaveFocus()
    expect(await findPeriod()).toHaveDisplayValue('This month')
    const back = screen.getByRole('link', { name: 'Back to How often' })
    expect(back).toHaveAttribute('href', '/history/how-often?period=month&person=2')

    await user.click(back)
    expect(await screen.findByRole('heading', { level: 1, name: 'How often' })).toHaveFocus()
    expect(await findPeriod()).toHaveDisplayValue('This month')
    expect(await findPerson('Mia')).toBeChecked()
  })

  it('comes back to the same place on the page', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo')
    const { user } = setUp({ routes: choreRoutes })
    const row = await screen.findByRole('link', { name: /^Dishes ?5 times/ })
    window.scrollY = 640
    fireEvent.scroll(window)

    await user.click(row)
    await screen.findByRole('heading', { level: 1, name: 'Dishes' })
    window.scrollY = 0
    await user.click(screen.getByRole('link', { name: 'Back to How often' }))

    await screen.findByText(/\b9 chores done\./)
    expect(scrollTo).toHaveBeenLastCalledWith(0, 640)
  })

  it('keeps the focus on a picked period', async () => {
    const { user } = setUp({ routes: choreRoutes })

    const period = await findPeriod()
    period.focus()
    await user.selectOptions(period, 'This month')

    expect(await findPeriod()).toHaveFocus()
  })
})
