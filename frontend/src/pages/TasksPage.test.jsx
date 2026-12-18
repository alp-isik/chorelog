// The tasks page: the chore list, logging and undo, through the whole app
// with a fake API.

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { saveToken } from '../api'
import { OPEN_PAUSE_MS } from '../components/Sheet'
import { dayBefore, dayKey } from '../tasks/time'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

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
  saveToken('tok')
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

function completionFor(task, pointsEarned, { id = 99, option = null, completedAt } = {}) {
  const completion = {
    id,
    task,
    option,
    pointsEarned,
    completedAt: completedAt ?? new Date().toISOString(),
  }
  return { status: 201, body: { completion } }
}

// A clock that moves only when the test says so. A second tap on a chore
// within a second is ignored, so a test that logs it again moves past that.
function fakeClock() {
  let now = Date.now()
  vi.spyOn(Date, 'now').mockImplementation(() => now)
  return { pass: (ms) => (now += ms) }
}

// Opens a chore's log sheet, and lets the time pass in which a tap on the
// same spot is the second tap of a double tap. In jsdom, every tap without a
// place is on the same spot.
async function openSheet(user, clock, name) {
  await user.click(await screen.findByRole('button', { name: `Log ${name}` }))
  clock.pass(OPEN_PAUSE_MS)
  return screen.getByRole('dialog', { name })
}

// The same for the form that "⋯" opens on a simple chore.
async function openForm(user, clock, name) {
  await user.click(await screen.findByRole('button', { name: `More for ${name}` }))
  clock.pass(OPEN_PAUSE_MS)
  return screen.getByRole('dialog', { name })
}

// A tap on a place of the screen.
function tapAt(user, target, x, y) {
  return user.pointer({ keys: '[MouseLeft]', target, coords: { clientX: x, clientY: y } })
}

function pointsLoadCount(fetchMock) {
  return sentBodies(fetchMock, 'GET', '/api/group/points?period=week').length
}

describe('chore list', () => {
  it('groups chores by category with "Other" last, and shows their points', async () => {
    setUp()

    // The page heading (h1), then one h2 per category.
    await screen.findByRole('heading', { name: 'Kitchen' })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Chores')
    const headings = screen.getAllByRole('heading', { level: 2 })
    expect(headings.map((heading) => heading.textContent)).toEqual(['Kitchen', 'Other'])
    // 2 points x medium (2), 5 x high (3), options 4 and 6 x low (1); Legs is archived.
    expect(screen.getByRole('button', { name: 'Log Dishes' })).toHaveTextContent('4 pts')
    expect(screen.getByRole('button', { name: 'Log Fix something' })).toHaveTextContent('15 pts')
    expect(screen.getByRole('button', { name: 'Log Gym' })).toHaveTextContent('4–6 pts')
  })

  it('shows one category at a time with the category buttons, and all again', async () => {
    const bathroom = { id: 2, name: 'Bathroom' }
    const shower = { ...dishes, id: 13, name: 'Clean the shower', category: bathroom }
    const { user } = setUp({ tasks: [gym, shower, dishes, fixSomething] })
    await screen.findByRole('heading', { name: 'Kitchen' })

    const toggle = screen.getByRole('button', { name: 'Category: All' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('group', { name: 'Show chores for' })).not.toBeInTheDocument()

    await user.click(toggle)
    const categories = within(screen.getByRole('group', { name: 'Show chores for' }))
    expect(categories.getAllByRole('radio').map((radio) => radio.labels[0].textContent)).toEqual([
      'All',
      'Bathroom',
      'Kitchen',
      'Other',
    ])
    expect(categories.getByRole('radio', { name: 'All' })).toBeChecked()

    // A pick keeps the categories open, to look through them one by one.
    await user.click(categories.getByRole('radio', { name: 'Bathroom' }))
    expect(screen.getByRole('group', { name: 'Show chores for' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Category: Bathroom' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log Clean the shower' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log Dishes' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Kitchen' })).not.toBeInTheDocument()

    await user.click(categories.getByRole('radio', { name: 'All' }))
    expect(screen.getByRole('button', { name: 'Category: All' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log Gym' })).toBeInTheDocument()
  })

  it('has no category buttons with only one group', async () => {
    setUp({ tasks: [dishes, fixSomething] })

    await screen.findByRole('heading', { name: 'Kitchen' })
    expect(screen.queryByRole('button', { name: /^Category:/ })).not.toBeInTheDocument()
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

describe('your usual', () => {
  // Alp: Dishes 3 times, Fix something twice, Gym once. Mia: Gym 5 times.
  const monthLogs = [
    usualLog(1, dishes, alpInFlat),
    usualLog(2, dishes, alpInFlat),
    usualLog(3, dishes, alpInFlat),
    usualLog(4, fixSomething, alpInFlat),
    usualLog(5, fixSomething, alpInFlat),
    usualLog(6, gym, alpInFlat),
    ...[7, 8, 9, 10, 11].map((id) => usualLog(id, gym, mia)),
  ]

  async function usualRows() {
    const usual = (await screen.findByRole('heading', { name: 'Your usual' })).parentElement
    const rows = within(usual).getAllByRole('button', { name: /^Log / })
    return rows.map((row) => row.getAttribute('aria-label'))
  }

  it('shows the chores you logged at least twice on top, most first', async () => {
    setUp({ monthLogs })

    expect(await usualRows()).toEqual(['Log Dishes', 'Log Fix something'])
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
    setUp({ tasks: [plainDishes, plainFix], monthLogs })

    expect(await usualRows()).toEqual(['Log Dishes', 'Log Fix something'])
    const headings = screen.getAllByRole('heading', { level: 2 })
    expect(headings.map((heading) => heading.textContent)).toEqual(['Your usual', 'All chores'])
  })

  it('is not there when no chore was logged twice', async () => {
    setUp({ monthLogs: [usualLog(1, dishes, alpInFlat), usualLog(2, gym, alpInFlat)] })

    await screen.findByRole('heading', { name: 'Kitchen' })
    expect(screen.queryByRole('heading', { name: 'Your usual' })).not.toBeInTheDocument()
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
    const { routes } = setUp({ monthLogs })
    routes['GET /api/completions?days=30'] = () =>
      new Promise((resolve) => {
        answerLogs = resolve
      })

    expect(await screen.findByText('Loading chores…')).toBeInTheDocument()
    await waitFor(() => expect(answerLogs).toBeDefined())
    expect(screen.queryByRole('button', { name: /^Log / })).not.toBeInTheDocument()
    answerLogs({ body: { completions: monthLogs } })
    expect(await usualRows()).toEqual(['Log Dishes', 'Log Fix something'])
  })

  it('hides while one category shows', async () => {
    const { user } = setUp({ monthLogs })
    await screen.findByRole('heading', { name: 'Your usual' })

    await user.click(screen.getByRole('button', { name: 'Category: All' }))
    await user.click(screen.getByRole('radio', { name: 'Kitchen' }))
    expect(screen.queryByRole('heading', { name: 'Your usual' })).not.toBeInTheDocument()
  })

  it('logs in one tap, and stays the same after the log, so no row moves', async () => {
    const { routes, fetchMock, user } = setUp({ monthLogs })
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    await usualRows()

    await user.click(screen.getAllByRole('button', { name: 'Log Dishes' })[0])

    expect(await findMessage('status', 'Logged Dishes, +4 pts')).toBeInTheDocument()
    expect(pointsLoadCount(fetchMock)).toBe(2)
    expect(sentBodies(fetchMock, 'GET', '/api/completions?days=30')).toHaveLength(1)
    expect(await usualRows()).toEqual(['Log Dishes', 'Log Fix something'])
  })
})

describe('logging a chore', () => {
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

  it('takes an amount of at most 10, and "One more" stops at 10', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 40)

    await openForm(user, clock, 'Dishes')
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
    const clock = fakeClock()
    const { fetchMock, user } = setUp()

    const form = await openForm(user, clock, 'Dishes')
    await user.click(within(form).getByRole('button', { name: 'One more' }))
    expect(within(form).getByLabelText('How many')).toHaveTextContent('2')
    await user.click(within(form).getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More for Dishes' })).toHaveFocus()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toHaveLength(0)
  })

  it('closes the form after a log, with the focus on the Log button of the row', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 8)

    const form = await openForm(user, clock, 'Dishes')
    await user.click(within(form).getByRole('button', { name: 'One more' }))
    await user.click(within(form).getByRole('button', { name: /^Log it, \+8\spts$/ }))

    expect(await findMessage('status', 'Logged Dishes, +8 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toEqual([{ quantity: 2 }])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log Dishes' })).toHaveFocus()
  })

  it('shows the API error in the form and keeps it open with its values', async () => {
    const clock = fakeClock()
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = {
      status: 503,
      body: { error: 'The database is not available.' },
    }

    const form = await openForm(user, clock, 'Dishes')
    await user.type(within(form).getByLabelText('Note (optional)'), 'The big pan')
    await user.click(within(form).getByRole('button', { name: /^Log it/ }))

    expect(form).toContainElement(await findMessage('alert', 'The database is not available.'))
    expect(within(form).getByLabelText('Note (optional)')).toHaveValue('The big pan')
  })

  it('has no "⋯" button for a chore whose Log button opens a sheet', async () => {
    setUp()

    await screen.findByRole('button', { name: 'Log Gym' })
    expect(screen.getByRole('button', { name: 'More for Dishes' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'More for Gym' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'More for Fix something' })).not.toBeInTheDocument()
  })

  it('opens the sheet for a chore with options, logs the option tapped and closes', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/11/complete'] = completionFor(gym, 12)

    const sheet = await openSheet(user, clock, 'Gym')
    expect(within(sheet).queryByText('Legs')).not.toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'How many, when, note' }))
    await user.click(within(sheet).getByRole('button', { name: 'One more' }))
    await user.click(within(sheet).getByRole('button', { name: 'Pull, 6 pts' }))

    expect(await findMessage('status', 'Logged Gym, +12 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toEqual([
      { quantity: 2, selectedOptionId: 6 },
    ])
    // The sheet closed: the focus is back on the chore's Log button.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log Gym' })).toHaveFocus()
  })

  it('ignores the second tap of a double tap on Log: it never logs or closes the sheet', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/11/complete'] = completionFor(gym, 4)

    await tapAt(user, await screen.findByRole('button', { name: 'Log Gym' }), 300, 600)
    const sheet = screen.getByRole('dialog', { name: 'Gym' })
    const push = screen.getByRole('button', { name: 'Push, 4 pts' })
    clock.pass(OPEN_PAUSE_MS - 1)
    // A finger does not land on exactly the same spot. The sheet itself is
    // the backdrop.
    for (const target of [push, screen.getByRole('button', { name: 'Close' }), sheet]) {
      await tapAt(user, target, 320, 570)
    }
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toHaveLength(0)
    expect(screen.getByRole('dialog', { name: 'Gym' })).toBe(sheet)

    clock.pass(1)
    await tapAt(user, push, 300, 600)
    expect(await findMessage('status', 'Logged Gym, +4 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toEqual([
      { quantity: 1, selectedOptionId: 5 },
    ])
  })

  it('counts a quick tap somewhere else in the sheet, so the log has the day that was tapped', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)

    await tapAt(user, await screen.findByRole('button', { name: 'More for Dishes' }), 345, 600)
    clock.pass(200)
    await tapAt(user, screen.getByRole('radio', { name: 'Yesterday' }), 150, 690)
    expect(screen.getByRole('radio', { name: 'Yesterday' })).toBeChecked()
    clock.pass(100)
    await tapAt(user, screen.getByRole('button', { name: /^Log it for yesterday/ }), 190, 770)

    const [body] = sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')
    const yesterday = dayBefore(dayKey(new Date(), 'Europe/Oslo'))
    expect(body.completedAt).toMatch(new RegExp(`^${yesterday}T1[01]:00`))
  })

  it('logs an option with a quick tap too', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/11/complete'] = completionFor(gym, 4)

    await tapAt(user, await screen.findByRole('button', { name: 'Log Gym' }), 300, 600)
    clock.pass(200)
    await tapAt(user, screen.getByRole('button', { name: 'Push, 4 pts' }), 60, 640)

    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toEqual([
      { quantity: 1, selectedOptionId: 5 },
    ])
  })

  it('shows the API error in the sheet and keeps it open', async () => {
    const clock = fakeClock()
    const { routes, user } = setUp()
    routes['POST /api/tasks/11/complete'] = {
      status: 400,
      body: { error: 'This option has been archived.' },
    }

    const sheet = await openSheet(user, clock, 'Gym')
    await user.click(within(sheet).getByRole('button', { name: 'Push, 4 pts' }))

    const message = await findMessage('alert', 'This option has been archived.')
    expect(sheet).toContainElement(message)
    expect(screen.getByRole('dialog', { name: 'Gym' })).toBeInTheDocument()
  })

  it('does not lower the amount below 1', async () => {
    const clock = fakeClock()
    const { user } = setUp()

    await openForm(user, clock, 'Dishes')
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
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/12/complete'] = completionFor(fixSomething, 15)

    await openSheet(user, clock, 'Fix something')
    await user.click(screen.getByRole('button', { name: /^Log it, \+15\spts$/ }))
    expect(await findMessage('alert', 'This chore needs a note.')).toBeInTheDocument()
    expect(screen.getByLabelText('Note')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Note')).toHaveAccessibleDescription('This chore needs a note.')

    await user.type(screen.getByLabelText('Note'), '  The door hinge ')
    await user.click(screen.getByRole('button', { name: /^Log it, \+15\spts$/ }))

    expect(await findMessage('status', 'Logged Fix something')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/12/complete')).toEqual([
      { quantity: 1, comment: 'The door hinge' },
    ])
  })

  it('needs a note in the sheet for a chore with options that requires one', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp({ tasks: [{ ...gym, requiresComment: true }] })
    routes['POST /api/tasks/11/complete'] = completionFor(gym, 4)

    // The fields start open, because the note is needed.
    const sheet = await openSheet(user, clock, 'Gym')
    expect(within(sheet).getByRole('button', { name: 'How many, when, note' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    await user.click(within(sheet).getByRole('button', { name: 'Push, 4 pts' }))
    expect(await findMessage('alert', 'This chore needs a note.')).toBeInTheDocument()
    expect(within(sheet).getByLabelText('Note')).toHaveAttribute('aria-invalid', 'true')
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toHaveLength(0)

    await user.type(within(sheet).getByLabelText('Note'), 'Chest day')
    await user.click(within(sheet).getByRole('button', { name: 'Push, 4 pts' }))
    expect(await findMessage('status', 'Logged Gym, +4 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toEqual([
      { quantity: 1, comment: 'Chest day', selectedOptionId: 5 },
    ])
  })

  it('logs for yesterday in one more tap, as noon in Oslo, and the message says so', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    // Oslo is UTC+1 or UTC+2: its noon is 11:00 or 10:00 in UTC.
    const yesterday = dayBefore(dayKey(new Date(), 'Europe/Oslo'))
    let sent
    routes['POST /api/tasks/10/complete'] = (options) => {
      sent = JSON.parse(options.body)
      return completionFor(dishes, 4, { completedAt: sent.completedAt })
    }

    const form = await openForm(user, clock, 'Dishes')
    expect(within(form).getByRole('radio', { name: 'Today' })).toBeChecked()
    await user.click(within(form).getByRole('radio', { name: 'Yesterday' }))
    await user.click(within(form).getByRole('button', { name: /^Log it for yesterday, \+4\spts$/ }))

    expect(await findMessage('status', 'Logged Dishes for yesterday, +4 pts')).toBeInTheDocument()
    expect(sent.quantity).toBe(1)
    expect(sent.completedAt).toMatch(new RegExp(`^${yesterday}T1[01]:00:00.000Z$`))
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toHaveLength(1)
  })

  it('logs for a picked day, needs the day, and blocks one in the future', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4, {
      completedAt: '2026-03-04T11:00:00.000Z',
    })

    const form = await openForm(user, clock, 'Dishes')
    await user.click(within(form).getByRole('radio', { name: 'Pick a day' }))
    const day = within(form).getByLabelText('Day')
    const logIt = within(form).getByRole('button', { name: /^Log it, \+4\spts$/ })
    expect(day).toHaveValue('')

    await user.click(logIt)
    expect(await findMessage('alert', 'Pick the day you did it.')).toBeInTheDocument()
    expect(day).toHaveAccessibleDescription('Pick the day you did it.')

    // The browser blocks a day after the field's max (today) and sends nothing.
    fireEvent.change(day, { target: { value: '2099-01-01' } })
    expect(logIt).toHaveTextContent(/^Log it, \+4/)
    await user.click(logIt)
    expect(day).toBeInvalid()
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

  it('a picked day that is today logs the time of now', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)

    const form = await openForm(user, clock, 'Dishes')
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
      status: 404,
      body: { error: 'This chore is not on the list any more. Reload the page.' },
    }

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))

    expect(
      await findMessage('alert', 'This chore is not on the list any more. Reload the page.'),
    ).toBeInTheDocument()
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

// 9 dishes, where anyone may add one. Soup was cooked last, then Pasta.
const DISHES = ['Curry', 'Pasta', 'Pizza', 'Salad', 'Soup', 'Stew', 'Sushi', 'Tacos', 'Wok']
const meal = {
  id: 18,
  name: 'Make dinner',
  basePoints: 2,
  priority: 'low',
  hasOptions: true,
  requiresComment: false,
  membersAddOptions: true,
  category: kitchen,
  options: DISHES.map((label, index) => ({
    id: 40 + index,
    label,
    points: 2,
    isActive: true,
    lastLoggedAt: { Pasta: '2026-12-01T18:00:00.000Z', Soup: '2026-12-10T18:00:00.000Z' }[label],
  })),
}

describe('chores with few options, and chores that are just counted', () => {
  it('shows one Log button for a chore with few options too, and no option buttons', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp({ tasks: [lift] })
    routes['POST /api/tasks/16/complete'] = completionFor(lift, 4, { option: lift.options[1] })

    const logLift = await screen.findByRole('button', { name: 'Log Lift' })
    expect(logLift).toHaveAttribute('aria-haspopup', 'dialog')
    expect(screen.queryByRole('button', { name: /^Log Lift:/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'More for Lift' })).not.toBeInTheDocument()

    const sheet = await openSheet(user, clock, 'Lift')
    await user.click(within(sheet).getByRole('button', { name: 'Pull, 4 pts' }))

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
  it('finds chores by their name or the name of an option', async () => {
    const { user } = setUp()
    const search = await screen.findByRole('searchbox', { name: 'Search chores' })

    await user.type(search, 'CORE')
    expect(screen.getByRole('button', { name: 'Log Gym' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log Dishes' })).not.toBeInTheDocument()

    await user.clear(search)
    await user.type(search, ' dish')
    expect(screen.getByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log Gym' })).not.toBeInTheDocument()
  })

  it('says when no chore matches, and hides "Your usual" while it searches', async () => {
    const usual = [usualLog(1, dishes, alpInFlat), usualLog(2, dishes, alpInFlat)]
    const { user } = setUp({ monthLogs: usual })
    expect(await screen.findByRole('heading', { name: 'Your usual' })).toBeInTheDocument()

    await user.type(screen.getByRole('searchbox', { name: 'Search chores' }), 'dish')
    expect(screen.queryByRole('heading', { name: 'Your usual' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Log Dishes' })).toHaveLength(1)

    await user.type(screen.getByRole('searchbox', { name: 'Search chores' }), 'washer')
    expect(screen.getByText(/^No chores match\./)).toBeInTheDocument()
  })

  it('finds all chores of a category by its name', async () => {
    const { user } = setUp()

    await user.type(await screen.findByRole('searchbox', { name: 'Search chores' }), 'kitch')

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
      routes: { 'GET /api/group/points?period=week': { body: { members } } },
    })

    await user.type(await screen.findByRole('searchbox', { name: 'Search chores' }), 'litter')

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

    await user.type(await screen.findByRole('searchbox', { name: 'Search chores' }), ' litter ')
    await user.click(screen.getByRole('button', { name: 'Add "litter"' }))
    const sheet = screen.getByRole('dialog', { name: 'Add a chore' })
    expect(await within(sheet).findByLabelText('Name')).toHaveValue('litter')
    await user.type(within(sheet).getByLabelText('Points'), '3')
    routes['GET /api/tasks'] = { body: { tasks: [gym, dishes, litter] } }
    await user.click(within(sheet).getByRole('button', { name: 'Add chore' }))

    expect(await findMessage('status', 'Added litter.')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Log litter' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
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

describe('who did it today', () => {
  const doneNow = { lastLoggedAt: new Date().toISOString(), timesToday: 1 }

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
        { ...dishes, ...evening, timesToday: 1, lastLoggedBy: mia },
        {
          ...dishes,
          ...evening,
          id: 13,
          name: 'Feed the dog',
          timesToday: 2,
          lastLoggedBy: { id: 1, username: 'Alp' },
        },
        // 23:59 the evening before.
        {
          ...fixSomething,
          lastLoggedAt: '2026-12-17T22:59:00.000Z',
          timesToday: 0,
          lastLoggedBy: mia,
        },
        { ...gym, lastLoggedAt: null, timesToday: 0, lastLoggedBy: null },
      ],
    })

    const row = await screen.findByRole('button', { name: 'Log Dishes' })
    expect(row).toHaveAccessibleDescription(/^4 pts ?, done today by Mia at (18:16|6:16\sPM)$/)
    expect(row).toHaveTextContent(/Mia, (18:16|6:16\sPM)Log$/)
    const dogRow = screen.getByRole('button', { name: 'Log Feed the dog' })
    expect(dogRow).toHaveAccessibleDescription(
      /^4 pts ?, done 2 times today, last by You at (18:16|6:16\sPM)$/,
    )
    expect(dogRow).toHaveTextContent(/You, (18:16|6:16\sPM)2×todayLog$/)
    expect(screen.getByRole('button', { name: 'Log Fix something' })).toHaveAccessibleDescription(
      '15 pts',
    )
    expect(screen.getByRole('button', { name: 'Log Gym' })).toHaveAccessibleDescription('4–6 pts')
  })

  it('shows nothing of yesterday on a page that stays open past midnight', async () => {
    fakeTimeInOslo('23:50')
    const { fetchMock } = setUp({
      tasks: [
        {
          ...dishes,
          lastLoggedAt: '2026-12-18T22:40:00.000Z',
          timesToday: 2,
          lastLoggedBy: mia,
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

    routes['GET /api/tasks'] = {
      body: {
        tasks: [{ ...dishes, ...doneNow, lastLoggedBy: { id: 1, username: 'Alp' } }, fixSomething],
      },
    }
    routes['DELETE /api/completions/99'] = { body: { message: 'Completion deleted.' } }
    const clock = fakeClock()
    clock.pass(1000)
    await user.click(screen.getByRole('button', { name: 'Undo Dishes' }))
    await waitFor(() => expect(row).toHaveAccessibleDescription(/done today by You at/))
  })
})

describe('the log sheet', () => {
  function optionNames(container) {
    return within(container)
      .queryAllByRole('listitem')
      .map((item) => within(item).getByRole('button').getAttribute('aria-label'))
  }

  it('shows the options in the order they were made, also when others were logged last', async () => {
    const clock = fakeClock()
    const loggedAt = {
      Back: '2026-12-11T18:00:00.000Z',
      Arms: '2026-12-10T18:00:00.000Z',
      Pull: '2026-12-09T18:00:00.000Z',
    }
    const recentGym = {
      ...gym,
      options: gym.options.map((option) => ({ ...option, lastLoggedAt: loggedAt[option.label] })),
    }
    const { user } = setUp({ tasks: [recentGym] })

    const sheet = await openSheet(user, clock, 'Gym')

    // 5 options: one list, with no "Recent" and no search.
    expect(within(sheet).getByText('Pick one to log.')).toBeInTheDocument()
    expect(optionNames(sheet)).toEqual([
      'Push, 4 pts',
      'Pull, 6 pts',
      'Core, 5 pts',
      'Arms, 5 pts',
      'Back, 5 pts',
    ])
    expect(within(sheet).queryByRole('heading', { name: 'Recent' })).not.toBeInTheDocument()
    expect(within(sheet).queryByRole('searchbox')).not.toBeInTheDocument()
  })

  it('with more than 8 options, shows "Recent" first, then all of them in the order they were made', async () => {
    const clock = fakeClock()
    const { user } = setUp({ tasks: [meal] })

    const sheet = await openSheet(user, clock, 'Make dinner')

    const recent = within(sheet).getByRole('heading', { name: 'Recent' }).closest('section')
    const all = within(sheet).getByRole('heading', { name: 'All' }).closest('section')
    expect(optionNames(recent)).toEqual(['Soup, 2 pts', 'Pasta, 2 pts'])
    expect(optionNames(all)).toEqual([
      'Curry, 2 pts',
      'Pasta, 2 pts',
      'Pizza, 2 pts',
      'Salad, 2 pts',
      'Soup, 2 pts',
      'Stew, 2 pts',
      'Sushi, 2 pts',
      'Tacos, 2 pts',
      'Wok, 2 pts',
    ])
  })

  it('finds an option with the search, says how many it found, and logs it', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp({ tasks: [meal] })
    routes['POST /api/tasks/18/complete'] = completionFor(meal, 2)

    const sheet = await openSheet(user, clock, 'Make dinner')
    const search = within(sheet).getByLabelText('What was it? (optional)')
    await user.type(search, 'SU')

    expect(within(sheet).queryByRole('heading', { name: 'Recent' })).not.toBeInTheDocument()
    expect(optionNames(sheet)).toEqual(['Sushi, 2 pts'])
    expect(await findMessage('status', '1 found')).toBeInTheDocument()

    await user.type(search, 'x')
    expect(await findMessage('status', 'None found.')).toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'sushi')
    await user.click(within(sheet).getByRole('button', { name: 'Sushi, 2 pts' }))
    expect(await findMessage('status', 'Logged Make dinner, +2 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/18/complete')).toEqual([
      { quantity: 1, selectedOptionId: 46 },
    ])
  })

  it('a long list with fixed options has a search only', async () => {
    const clock = fakeClock()
    const { user } = setUp({ tasks: [{ ...meal, membersAddOptions: false }] })

    const sheet = await openSheet(user, clock, 'Make dinner')
    await user.type(within(sheet).getByRole('searchbox', { name: 'Search the list' }), 'ta')

    expect(optionNames(sheet)).toEqual(['Pasta, 2 pts', 'Tacos, 2 pts'])
    expect(within(sheet).queryByRole('button', { name: /^Log it|^Add/ })).not.toBeInTheDocument()
  })

  it('a new name is added without points and logged, in one tap', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp({ tasks: [meal] })
    const taco = { id: 60, label: 'Taco Tuesday', points: 2, isActive: true, lastLoggedAt: null }
    routes['POST /api/tasks/18/options'] = { status: 201, body: { option: taco } }
    routes['POST /api/tasks/18/complete'] = completionFor(meal, 2, { option: taco })

    const sheet = await openSheet(user, clock, 'Make dinner')
    await user.type(within(sheet).getByLabelText('What was it? (optional)'), ' Taco Tuesday ')
    routes['GET /api/tasks'] = { body: { tasks: [{ ...meal, options: [...meal.options, taco] }] } }
    await user.click(within(sheet).getByRole('button', { name: /^Add and log, \+2\spts$/ }))

    expect(
      await findMessage('status', 'Logged Make dinner: Taco Tuesday, +2 pts'),
    ).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/18/options')).toEqual([
      { label: 'Taco Tuesday' },
    ])
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/18/complete')).toEqual([
      { quantity: 1, selectedOptionId: 60 },
    ])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('a typed name that is on the list logs that one, and adds nothing', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp({ tasks: [meal] })
    routes['POST /api/tasks/18/complete'] = completionFor(meal, 2, { option: meal.options[1] })

    const sheet = await openSheet(user, clock, 'Make dinner')
    await user.type(within(sheet).getByLabelText('What was it? (optional)'), ' pasta{Enter}')

    expect(await findMessage('status', 'Logged Make dinner: Pasta, +2 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/18/options')).toHaveLength(0)
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/18/complete')).toEqual([
      { quantity: 1, selectedOptionId: meal.options[1].id },
    ])
  })

  it('says that a typed name is archived, before the API sees it', async () => {
    const clock = fakeClock()
    const stew = { id: 70, label: 'Fish stew', points: 2, isActive: false, lastLoggedAt: null }
    const { fetchMock, user } = setUp({ tasks: [{ ...meal, options: [stew] }] })

    const sheet = await openSheet(user, clock, 'Make dinner')
    await user.type(within(sheet).getByLabelText('What was it? (optional)'), 'fish stew{Enter}')

    expect(await findMessage('alert', '"Fish stew" is archived.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/18/options')).toHaveLength(0)
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/18/complete')).toHaveLength(0)
  })

  it('logs a chore with an empty list without a name, at its own points', async () => {
    const clock = fakeClock()
    const emptyMeal = { ...meal, priority: 'medium', options: [] }
    const { routes, fetchMock, user } = setUp({ tasks: [emptyMeal] })
    routes['POST /api/tasks/18/complete'] = completionFor(emptyMeal, 12)

    // 2 points x 2 for medium.
    expect(await screen.findByRole('button', { name: 'Log Make dinner' })).toHaveTextContent(
      '4 pts',
    )
    const sheet = await openSheet(user, clock, 'Make dinner')
    expect(within(sheet).queryByText(/^Pick one/)).not.toBeInTheDocument()
    expect(optionNames(sheet)).toEqual([])

    // 3 times: 3 x 4 points.
    await user.click(within(sheet).getByRole('button', { name: 'How many, when, note' }))
    await user.click(within(sheet).getByRole('button', { name: 'One more' }))
    await user.click(within(sheet).getByRole('button', { name: 'One more' }))
    await user.click(within(sheet).getByRole('button', { name: /^Log it, \+12\spts$/ }))

    expect(await findMessage('status', 'Logged Make dinner, +12 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/18/options')).toHaveLength(0)
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/18/complete')).toEqual([{ quantity: 3 }])
  })

  it('says the picked day right over the names, where one tap logs', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/11/complete'] = completionFor(gym, 4)

    const sheet = await openSheet(user, clock, 'Gym')
    await user.click(within(sheet).getByRole('button', { name: 'How many, when, note' }))
    await user.click(within(sheet).getByRole('radio', { name: 'Yesterday' }))

    const dayLine = within(sheet).getByText('Pick one to log for yesterday.')
    // Under the fields, over the names.
    const { DOCUMENT_POSITION_PRECEDING, DOCUMENT_POSITION_FOLLOWING } = Node
    const dayField = within(sheet).getByRole('radio', { name: 'Yesterday' })
    const push = within(sheet).getByRole('button', { name: 'Push, 4 pts' })
    expect(dayLine.compareDocumentPosition(dayField)).toBe(DOCUMENT_POSITION_PRECEDING)
    expect(dayLine.compareDocumentPosition(push)).toBe(DOCUMENT_POSITION_FOLLOWING)
    await user.click(push)
    const [body] = sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')
    expect(body).toMatchObject({ selectedOptionId: 5, completedAt: expect.any(String) })
  })

  it('says the picked day on the button of a chore with a name field', async () => {
    const clock = fakeClock()
    const { user } = setUp({ tasks: [meal] })

    const sheet = await openSheet(user, clock, 'Make dinner')
    await user.click(within(sheet).getByRole('button', { name: 'How many, when, note' }))
    await user.click(within(sheet).getByRole('radio', { name: 'Yesterday' }))

    expect(
      within(sheet).getByRole('button', { name: /^Log it for yesterday, \+2\spts$/ }),
    ).toBeInTheDocument()
    await user.type(within(sheet).getByLabelText('What was it? (optional)'), 'Kebab plate')
    expect(
      within(sheet).getByRole('button', { name: /^Add and log for yesterday, \+2\spts$/ }),
    ).toBeInTheDocument()
  })

  it('a chore that has names can still be logged without one', async () => {
    const clock = fakeClock()
    // Feast gives 5, a log without a name the chore's own 2.
    const feast = { id: 71, label: 'Feast', points: 5, isActive: true, lastLoggedAt: null }
    const { routes, fetchMock, user } = setUp({ tasks: [{ ...meal, options: [feast] }] })
    routes['POST /api/tasks/18/complete'] = completionFor(meal, 2)

    expect(await screen.findByRole('button', { name: 'Log Make dinner' })).toHaveTextContent(
      '2–5 pts',
    )
    const sheet = await openSheet(user, clock, 'Make dinner')
    expect(optionNames(sheet)).toEqual(['Feast, 5 pts'])
    await user.click(within(sheet).getByRole('button', { name: /^Log it, \+2\spts$/ }))

    expect(await findMessage('status', 'Logged Make dinner, +2 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/18/complete')).toEqual([{ quantity: 1 }])
  })

  it('a chore with fixed options needs a pick: no name field and no "Log it"', async () => {
    const clock = fakeClock()
    const { user } = setUp()

    const sheet = await openSheet(user, clock, 'Gym')

    expect(within(sheet).queryByLabelText('What was it? (optional)')).not.toBeInTheDocument()
    expect(within(sheet).queryByRole('button', { name: /^Log it|^Add/ })).not.toBeInTheDocument()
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

  it('goes away by itself, and its status line stays on the page', async () => {
    const { routes } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    const logDishes = await screen.findByRole('button', { name: 'Log Dishes' })
    const status = screen.getByRole('status')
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
  // Undo ignores taps this soon after it shows: the second tap of a double tap on "Log".
  const UNDO_PAUSE_MS = 500
  const deleted = { body: { message: 'Completion deleted.' } }

  const sweep = { ...dishes, id: 13, name: 'Sweep' }

  function logRow(name) {
    return screen.getByRole('button', { name: `Log ${name}` }).closest('li')
  }

  // Logs a chore, and waits until Undo in its row takes taps.
  async function logAndWait(user, clock, name) {
    await user.click(await screen.findByRole('button', { name: `Log ${name}` }))
    const undo = await screen.findByRole('button', { name: `Undo ${name}` })
    clock.pass(UNDO_PAUSE_MS)
    return undo
  }

  // jsdom runs no CSS animations: animationEnd stands in for the 8 seconds.
  function endCountdown(undo) {
    fireEvent.animationEnd(undo.querySelector('.countdown-ring'))
  }

  it('shows in the row that was logged, in the place of "⋯"', async () => {
    const clock = fakeClock()
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)

    const undo = await logAndWait(user, clock, 'Dishes')

    expect(logRow('Dishes')).toContainElement(undo)
    expect(screen.queryByRole('button', { name: 'More for Dishes' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Undo/ })).toEqual([undo])
  })

  it('takes the log back, says so, loads the points again and brings "⋯" back', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    routes['DELETE /api/completions/99'] = deleted

    await user.click(await logAndWait(user, clock, 'Dishes'))

    expect(await findMessage('status', 'Undo: Dishes')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/99')).toHaveLength(1)
    expect(pointsLoadCount(fetchMock)).toBe(3)
    expect(screen.queryByRole('button', { name: /^Undo/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More for Dishes' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log Dishes' })).toHaveFocus()
  })

  it('keeps two quick logs on different chores, each with its own Undo', async () => {
    const clock = fakeClock()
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

    clock.pass(UNDO_PAUSE_MS)
    await user.click(undoDishes)
    expect(await findMessage('status', 'Undo: Dishes')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Undo Sweep' })).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/100')).toHaveLength(0)
  })

  it('shows only in the row that was tapped, for a chore in "Your usual" too', async () => {
    const usual = [usualLog(1, dishes, alpInFlat), usualLog(2, dishes, alpInFlat)]
    const { routes, user } = setUp({ monthLogs: usual })
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    await screen.findByRole('heading', { name: 'Your usual' })

    const [usualDishes, kitchenDishes] = screen.getAllByRole('button', { name: 'Log Dishes' })
    await user.click(usualDishes)

    const undo = await screen.findByRole('button', { name: 'Undo Dishes' })
    expect(usualDishes.closest('li')).toContainElement(undo)
    expect(
      within(kitchenDishes.closest('li')).getByRole('button', { name: 'More for Dishes' }),
    ).toBeInTheDocument()
  })

  it('shows for a chore with no "⋯" too', async () => {
    const clock = fakeClock()
    const { routes, user } = setUp()
    routes['POST /api/tasks/11/complete'] = completionFor(gym, 4)
    routes['DELETE /api/completions/99'] = deleted

    const sheet = await openSheet(user, clock, 'Gym')
    await user.click(within(sheet).getByRole('button', { name: 'Push, 4 pts' }))
    const undo = await screen.findByRole('button', { name: 'Undo Gym' })
    expect(logRow('Gym')).toContainElement(undo)
    clock.pass(UNDO_PAUSE_MS)
    await user.click(undo)

    expect(await findMessage('status', 'Undo: Gym')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Undo/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log Gym' })).toHaveFocus()
  })

  it('goes away when its ring runs out, and the log stays', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)

    const undo = await logAndWait(user, clock, 'Dishes')
    undo.focus()
    endCountdown(undo)

    expect(screen.queryByRole('button', { name: /^Undo/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'More for Dishes' })).toBeInTheDocument()
    // Undo had the focus: it moves to the Log button of the row.
    expect(screen.getByRole('button', { name: 'Log Dishes' })).toHaveFocus()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/99')).toHaveLength(0)
  })

  it('leaves the focus where it is when the ring runs out somewhere else', async () => {
    const clock = fakeClock()
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)

    const undo = await logAndWait(user, clock, 'Dishes')
    const search = screen.getByRole('searchbox', { name: 'Search chores' })
    await user.click(search)
    endCountdown(undo)

    expect(search).toHaveFocus()
  })

  it('moves the focus to Log when Undo takes the place of a focused "⋯"', async () => {
    const { routes, user } = setUp()
    let answerLog
    routes['POST /api/tasks/10/complete'] = () =>
      new Promise((resolve) => {
        answerLog = resolve
      })

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))
    await user.tab()
    expect(screen.getByRole('button', { name: 'More for Dishes' })).toHaveFocus()
    answerLog(completionFor(dishes, 4))

    expect(await screen.findByRole('button', { name: 'Undo Dishes' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log Dishes' })).toHaveFocus()
  })

  it('ignores the second tap of a double tap on Log', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    routes['DELETE /api/completions/99'] = deleted

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))
    const undo = await screen.findByRole('button', { name: 'Undo Dishes' })
    await user.click(undo)
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/99')).toHaveLength(0)

    clock.pass(UNDO_PAUSE_MS)
    await user.click(undo)
    expect(await findMessage('status', 'Undo: Dishes')).toBeInTheDocument()
  })

  it('a double tap on Undo does not log the chore again or open the form', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    routes['DELETE /api/completions/99'] = deleted

    const undo = await logAndWait(user, clock, 'Dishes')
    clock.pass(5000)
    await user.click(undo)
    await findMessage('status', 'Undo: Dishes')
    // Enter lands on Log, which has the focus now, and a tap on "⋯".
    await user.keyboard('{Enter}')
    await user.click(screen.getByRole('button', { name: 'More for Dishes' }))

    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toHaveLength(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows the error in the row when it fails, and can be tried again', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    routes['DELETE /api/completions/99'] = {
      status: 503,
      body: { error: 'The database is not available.' },
    }

    const undo = await logAndWait(user, clock, 'Dishes')
    const firstRing = undo.querySelector('.countdown-ring')
    await user.click(undo)

    const error = await findMessage('alert', 'The database is not available.')
    expect(logRow('Dishes')).toContainElement(error)
    expect(screen.getByRole('button', { name: 'Undo Dishes' })).toHaveFocus()
    // A new ring: there are 8 new seconds to try again.
    expect(undo.querySelector('.countdown-ring')).not.toBe(firstRing)

    routes['DELETE /api/completions/99'] = deleted
    await user.click(screen.getByRole('button', { name: 'Undo Dishes' }))
    expect(await findMessage('status', 'Undo: Dishes')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/99')).toHaveLength(2)
    expect(error).toBeEmptyDOMElement()
  })

  it('a second log on the same chore starts a new countdown, for the new log', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4, { id: 99 })
    const undo = await logAndWait(user, clock, 'Dishes')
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

    clock.pass(UNDO_PAUSE_MS)
    await user.click(screen.getByRole('button', { name: 'Undo Dishes' }))
    expect(await findMessage('status', 'Undo: Dishes')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/100')).toHaveLength(1)
  })
})
