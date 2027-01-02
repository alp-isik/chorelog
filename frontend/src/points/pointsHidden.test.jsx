// A household that hides its points: every page of it through the whole app with a fake API that
// still sends them, and the switch in the settings.

import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'
import { houseWithFloors } from '../test/homes'

const POINT_WORDS =
  /\bpts?\b|point|priority|winner|\bwon\b|prize|streak|podium|\bahead\b|just counted/i
const now = new Date().toISOString()
const alp = { id: 1, username: 'Alp', role: 'owner', color: 'blue' }
const mia = { id: 2, username: 'Mia', role: 'member', color: 'green' }
const owner = { ...alpInFlat, role: 'owner' }
const withoutPoints = { ...owner, household: { ...owner.household, pointsHidden: true } }

const makeChore = (id, name, fields) => ({
  id,
  name,
  basePoints: 4,
  roomPoints: null,
  priority: 'medium',
  hasOptions: false,
  membersAddOptions: false,
  requiresNote: false,
  category: { id: 5, name: 'Kitchen' },
  options: [],
  roomScope: 'none',
  roomKind: null,
  lastLoggedAt: null,
  ...fields,
})
const option = (id, label, points) => ({
  id,
  label,
  points,
  parentId: null,
  isActive: true,
  followsPoints: false,
  lastLoggedAt: null,
})
const dishes = makeChore(10, 'Dishes')
const vacuum = makeChore(11, 'Vacuum', { roomScope: 'home', roomPoints: 1, category: null })
const toilet = makeChore(12, 'Clean the toilet', {
  roomScope: 'kind',
  roomKind: 'bathroom',
  category: null,
})
const trash = makeChore(13, 'Trash', {
  hasOptions: true,
  options: [option(31, 'Paper', 1), option(32, 'Glass', 3)],
})
const gym = makeChore(14, 'Gym', { basePoints: 0 })
const chores = [dishes, vacuum, toilet, trash, gym]

const log = (chore, fields) => ({
  id: 50,
  chore,
  user: alp,
  option: null,
  quantity: 1,
  note: null,
  rooms: [],
  basePoints: 4,
  pointsEarned: 8,
  doneAt: now,
  createdAt: now,
  ...fields,
})
const numbers = {
  period: 'all',
  previous: null,
  since: null,
  until: null,
  timeZone: 'Europe/Oslo',
  times: 3,
  people: [
    { ...alp, isMember: true, lastLoggedAt: now, times: 2 },
    { ...mia, isMember: true, lastLoggedAt: now, times: 1 },
  ],
}
const timesOf = [
  { id: 1, times: 2 },
  { id: 2, times: 1 },
]
const lastDays = Array.from({ length: 10 }, (_, index) => ({
  day: `2026-12-${20 + index}`,
  people: [],
}))

function setUp({ user = withoutPoints, path = '/', more = {} } = {}) {
  markLogin()
  const household = { ...user.household, inviteCode: 'CDFH2345', members: [alp, mia] }
  const routes = {
    'GET /api/auth/me': { body: { user } },
    'GET /api/household': { body: { household } },
    'GET /api/chores': { body: { chores } },
    'GET /api/chores/archived': { body: { chores: [makeChore(15, 'Iron the shirts')] } },
    'GET /api/categories': { body: { categories: [{ id: 5, name: 'Kitchen' }] } },
    'GET /api/rooms': { body: houseWithFloors },
    'GET /api/logs/page': { body: { logs: [log(dishes)], next: null } },
    'GET /api/chores/10/logs?period=all': {
      body: { logs: [log(dishes)], next: null },
    },
    'GET /api/chores/10/logs?period=day': {
      body: { logs: [log(dishes)], next: null },
    },
    'GET /api/chores/12/logs': { body: { logs: [], next: null } },
    'GET /api/stats?period=all': {
      body: { ...numbers, chores: [{ id: 10, name: 'Dishes', times: 3, people: timesOf }] },
    },
    'GET /api/stats/chores/10?period=all': {
      body: { ...numbers, chore: { ...dishes, isActive: true }, options: [], days: lastDays },
    },
    'GET /api/rooms/stats': {
      body: {
        floors: houseWithFloors.floors,
        rooms: houseWithFloors.rooms.map((room) => ({ ...room, last: null })),
        hasOlderLogs: false,
      },
    },
    'GET /api/rooms/1/stats?period=all': {
      body: {
        ...numbers,
        room: { id: 1, name: 'Kitchen', floorName: 'Downstairs', inWholeHome: true },
        chores: [{ id: 11, name: 'Vacuum', times: 3, lastLoggedAt: now, people: timesOf }],
      },
    },
    ...more,
  }
  const fetchMock = mockApi(routes)
  renderApp(path)
  return { routes, fetchMock, user: userEvent.setup() }
}

// Every word on the page, also the ones only a screen reader or a mouse gets.
function allWords() {
  const named = [...document.querySelectorAll('[aria-label], [title], [placeholder]')]
  const names = named.flatMap((element) =>
    ['aria-label', 'title', 'placeholder'].map((name) => element.getAttribute(name)),
  )
  return [document.body.textContent, ...names].filter(Boolean).join('\n')
}

function expectNoPoints() {
  expect(allWords()).not.toMatch(POINT_WORDS)
}

const button = (name) => screen.getByRole('button', { name })
const findButton = (name) => screen.findByRole('button', { name })

describe('a household that hides its points', () => {
  it.each([
    ['/', 'Chores', 'Log Dishes'],
    ['/history', 'History', 'Edit list'],
    ['/people', 'People', 'Manage Mia'],
  ])('says none on %s', async (path, heading, lastButton) => {
    setUp({ path })

    await screen.findByRole('heading', { level: 1, name: heading })
    await findButton(lastButton)
    expectNoPoints()
  })

  it.each([
    ['/chores/10', 'Dishes', /3 times/],
    ['/history/how-often', 'How often', /3×/],
    ['/history/rooms', 'Rooms', /Upstairs/],
    ['/history/rooms/1', /kitchen/i, /Vacuum/],
    ['/privacy', 'Privacy', /What is stored/],
  ])('says none on %s', async (path, heading, words) => {
    setUp({ path })

    await screen.findByRole('heading', { level: 1, name: heading })
    await waitFor(() => expect(document.body).toHaveTextContent(words))
    expectNoPoints()
  })

  it('says none on the page for the first rooms', async () => {
    setUp({
      path: '/people/settings/rooms',
      more: { 'GET /api/rooms': { body: { floors: [], rooms: [] } } },
    })

    await screen.findByRole('checkbox', { name: 'More than one floor' })
    expectNoPoints()
  })

  it('has three tabs, and its old address of the points opens Chores', async () => {
    const { fetchMock } = setUp({ path: '/points' })

    expect(await screen.findByRole('heading', { level: 1, name: 'Chores' })).toBeInTheDocument()
    const tabs = within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link')
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Chores', 'History', 'People'])
    expect(tabs[0]).toHaveAttribute('aria-current', 'page')
    await findButton('Log Dishes')
    const asked = fetchMock.mock.calls.map(([url]) => url)
    expect(asked.filter((url) => /points|streaks|winners/.test(url))).toEqual([])
  })

  it('says none in the question before someone leaves or is removed', async () => {
    const { user } = setUp({ path: '/people' })
    await user.click(await findButton('Manage Mia'))
    await user.click(await findButton(/^Remove/))
    expect(screen.getByRole('main')).toHaveTextContent('Their logs stay. The old invite link')
    expectNoPoints()
    cleanup()

    const asMember = setUp({ user: { ...withoutPoints, role: 'member' }, path: '/people' })
    await asMember.user.click(await findButton('Leave household'))
    expect(screen.getByRole('main')).toHaveTextContent('Your logs stay.')
    expectNoPoints()
  })

  it('says in a row when the chore was done last, or who did it today', async () => {
    const doneToday = makeChore(10, 'Dishes', {
      lastLoggedAt: now,
      lastLoggedBy: { id: 2, username: 'Mia' },
      peopleToday: [{ id: 2, username: 'Mia', times: 1 }],
    })
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
    const old = makeChore(14, 'Gym', { lastLoggedAt: twoDaysAgo })
    setUp({ more: { 'GET /api/chores': { body: { chores: [doneToday, old] } } } })

    expect(await findButton('Log Dishes')).toHaveAccessibleDescription(/done today by Mia/)
    expect(button('Log Dishes')).not.toHaveAccessibleDescription(/Last done/)
    expect(button('Log Gym')).toHaveAccessibleDescription('Last done 2 days ago')
  })

  it('logs and takes back a chore with no word about points', async () => {
    const { user } = setUp({
      more: {
        'POST /api/chores/10/logs': {
          status: 201,
          body: { log: log(dishes), sameDay: null },
        },
        'DELETE /api/logs/50': { status: 204, body: null },
      },
    })

    await user.click(await findButton('Log Dishes'))
    expect(await findMessage('status', 'Logged Dishes.')).toBeInTheDocument()
    expectNoPoints()

    await user.click(await findButton('Undo Dishes'))
    expect(await findMessage('status', 'Removed Dishes.')).toBeInTheDocument()
    expectNoPoints()
  })

  it('says none in the sheets to log from', async () => {
    const { user } = setUp()

    await user.click(await findButton('More for Vacuum'))
    expect(button('Log it')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toHaveTextContent('All 7 rooms.')
    expectNoPoints()
    cleanup()

    const second = setUp()
    await second.user.click(await findButton('Log Trash'))
    expect(button('Paper')).toBeInTheDocument()
    expectNoPoints()
    cleanup()

    const third = setUp()
    await third.user.click((await screen.findAllByRole('button', { name: 'More for Dishes' }))[0])
    expect(button('Log it')).toBeInTheDocument()
    expectNoPoints()
  })

  it('has no points in edit mode, and an edit keeps the ones that are there', async () => {
    const { user, fetchMock } = setUp({
      path: '/admin',
      more: { 'PATCH /api/chores/10': { body: { chore: dishes } } },
    })

    await user.click(await findButton('Edit Dishes'))
    const name = screen.getByRole('textbox', { name: 'Name' })
    expectNoPoints()
    await user.type(name, ' by hand')
    await user.click(button('Save'))

    await waitFor(() =>
      expect(sentBodies(fetchMock, 'PATCH', '/api/chores/10')).toEqual([
        { name: 'Dishes by hand' },
      ]),
    )
    await user.click(screen.getByRole('radio', { name: 'Archived' }))
    expect(await screen.findByText('Iron the shirts')).toBeInTheDocument()
    expectNoPoints()
  })

  it('gives a new chore the points of a quick job, also each name on its list', async () => {
    const { user, fetchMock } = setUp({
      path: '/admin',
      more: { 'POST /api/chores': { status: 201, body: { chore: makeChore(16, 'Sort it') } } },
    })

    await user.click((await screen.findAllByRole('button', { name: /^Add a chore/ }))[0])
    await user.type(await screen.findByRole('textbox', { name: 'Name' }), 'Sort it')
    await user.click(screen.getByRole('checkbox', { name: 'Has a list to pick from' }))
    await user.type(screen.getByRole('textbox', { name: 'Name 1' }), 'Cans')
    expectNoPoints()
    await user.click(button('Add chore'))

    await waitFor(() => expect(sentBodies(fetchMock, 'POST', '/api/chores')).toHaveLength(1))
    expect(sentBodies(fetchMock, 'POST', '/api/chores')[0]).toMatchObject({
      name: 'Sort it',
      basePoints: 1,
      priority: 'low',
      options: [{ label: 'Cans', points: 1 }],
    })
  })
})

describe('the switch for the points', () => {
  it('hides them for the household and shows them again, at once', async () => {
    const { routes, fetchMock, user } = setUp({
      user: owner,
      path: '/people/settings',
      more: {
        'PATCH /api/household': ({ body }) => {
          const household = { ...owner.household, ...JSON.parse(body) }
          routes['GET /api/auth/me'] = { body: { user: { ...owner, household } } }
          return { body: { household } }
        },
      },
    })

    const box = await screen.findByRole('checkbox', { name: 'Points' })
    expect(box).toBeChecked()
    await user.click(box)
    expect(await findMessage('status', 'Points are off.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Points' })).toBeNull())
    expect(box).not.toBeChecked()

    await user.click(box)
    expect(await findMessage('status', 'Points are on.')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Points' })).toBeInTheDocument()
    expect(box).toBeChecked()
    expect(sentBodies(fetchMock, 'PATCH', '/api/household')).toEqual([
      { pointsHidden: true },
      { pointsHidden: false },
    ])
  })

  it('goes back when the API refuses, and says why under it', async () => {
    const { user } = setUp({
      user: owner,
      path: '/people/settings',
      more: { 'PATCH /api/household': { status: 500, body: { error: 'Something went wrong.' } } },
    })

    const box = await screen.findByRole('checkbox', { name: 'Points' })
    await user.click(box)
    expect(await findMessage('alert', 'Something went wrong.')).toBeInTheDocument()
    expect(box).toBeChecked()
  })

  it('is not there for a member', async () => {
    setUp({ user: alpInFlat, path: '/people/settings' })

    await screen.findByRole('heading', { level: 1, name: 'Settings' })
    expect(screen.queryByRole('checkbox', { name: 'Points' })).toBeNull()
  })
})
