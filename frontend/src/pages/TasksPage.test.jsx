// The tasks page: the chore list, logging and undo, through the whole app
// with a fake API.

import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { saveToken } from '../api'
import { OPEN_PAUSE_MS } from '../components/Sheet'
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
  logs = [],
  monthLogs = [],
} = {}) {
  saveToken('tok')
  const routes = {
    'GET /api/auth/me': { body: { user } },
    'GET /api/tasks': tasksAnswer,
    'GET /api/completions?days=7': { body: { completions: logs } },
    'GET /api/completions?days=30': { body: { completions: monthLogs } },
  }
  const fetchMock = mockApi(routes)
  renderApp('/')
  return { routes, fetchMock, user: userEvent.setup() }
}

function completionFor(task, pointsEarned, id = 99) {
  return { status: 201, body: { completion: { id, task, pointsEarned } } }
}

// A clock that moves only when the test says so. A second tap on a chore
// within a second is ignored, so a test that logs it again moves past that.
function fakeClock() {
  let now = Date.now()
  vi.spyOn(Date, 'now').mockImplementation(() => now)
  return { pass: (ms) => (now += ms) }
}

// Opens a chore's log sheet, and lets the time pass in which a tap in it
// is taken as the second tap of a double tap.
async function openSheet(user, clock, name) {
  await user.click(await screen.findByRole('button', { name: `Log ${name}` }))
  clock.pass(OPEN_PAUSE_MS)
  return screen.getByRole('dialog', { name })
}

function logsLoadCount(fetchMock) {
  return sentBodies(fetchMock, 'GET', '/api/completions?days=7').length
}

describe('chore list', () => {
  it('groups chores by category with "Other" last, and shows their points', async () => {
    setUp()

    // The page heading (h1), then one h2 per category, then "Last 7 days".
    await screen.findByRole('heading', { name: 'Kitchen' })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Chores')
    const headings = screen.getAllByRole('heading', { level: 2 })
    expect(headings.map((heading) => heading.textContent)).toEqual([
      'Kitchen',
      'Other',
      'Last 7 days',
    ])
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

  it('"Last 7 days" is closed at first, and the button on top opens it', async () => {
    const { user } = setUp({ logs: [makeLog(2, mia, 1)] })
    const toggle = await screen.findByRole('button', { name: 'Last 7 days' })
    await screen.findByRole('heading', { name: 'Kitchen' })

    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Mia')).not.toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Show the last 7 days' }))

    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(toggle).toHaveFocus()
    expect(screen.getByText('Mia')).toBeVisible()

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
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
      'Last 7 days',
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
    expect(headings.map((heading) => heading.textContent)).toEqual([
      'Your usual',
      'All chores',
      'Last 7 days',
    ])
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
    expect(logsLoadCount(fetchMock)).toBe(2)
    expect(sentBodies(fetchMock, 'GET', '/api/completions?days=30')).toHaveLength(1)
    expect(await usualRows()).toEqual(['Log Dishes', 'Log Fix something'])
  })
})

describe('logging a chore', () => {
  it('logs a simple chore in one tap, shows the points and loads the logs again', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))

    expect(await findMessage('status', 'Logged Dishes, +4 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toEqual([{}])
    expect(logsLoadCount(fetchMock)).toBe(2)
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
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 40)

    await user.click(await screen.findByRole('button', { name: 'More for Dishes' }))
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

  it('closes the open panel on a tap on the row, and logs nothing with the wrong amount', async () => {
    const { fetchMock, user } = setUp()

    await user.click(await screen.findByRole('button', { name: 'More for Dishes' }))
    await user.click(screen.getByRole('button', { name: 'One more' }))
    await user.click(screen.getByRole('button', { name: 'Log Dishes' }))

    expect(screen.queryByLabelText('How many')).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toHaveLength(0)
  })

  it('has no side button for a chore that always needs the panel', async () => {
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

  it('ignores a tap in the sheet just after it opens: the second tap of a double tap', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/11/complete'] = completionFor(gym, 4)

    await user.click(await screen.findByRole('button', { name: 'Log Gym' }))
    const push = screen.getByRole('button', { name: 'Push, 4 pts' })
    const detailsToggle = screen.getByRole('button', { name: 'How many, when, note' })
    await user.click(push)
    await user.click(detailsToggle)
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/complete')).toHaveLength(0)
    expect(detailsToggle).toHaveAttribute('aria-expanded', 'false')

    clock.pass(OPEN_PAUSE_MS)
    await user.click(push)
    expect(await findMessage('status', 'Logged Gym, +4 pts')).toBeInTheDocument()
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
    const { user } = setUp()

    await user.click(await screen.findByRole('button', { name: 'More for Dishes' }))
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

  it('needs a note for a chore that requires one', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/12/complete'] = completionFor(fixSomething, 15)

    await user.click(await screen.findByRole('button', { name: 'Log Fix something' }))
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

  it('sends an earlier time as an exact moment, and blocks one in the future', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)

    // The side button opens the panel for a simple chore.
    await user.click(await screen.findByRole('button', { name: 'More for Dishes' }))
    await user.click(screen.getByRole('radio', { name: 'Earlier' }))
    const timeInput = screen.getByLabelText('Date and time')

    // The browser blocks a time after the field's max (now) and sends nothing.
    fireEvent.change(timeInput, { target: { value: '2099-01-01T10:00' } })
    await user.click(screen.getByRole('button', { name: /^Log it, \+4\spts$/ }))
    expect(timeInput).toBeInvalid()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toEqual([])

    fireEvent.change(timeInput, { target: { value: '2026-12-01T09:30' } })
    await user.click(screen.getByRole('button', { name: /^Log it, \+4\spts$/ }))

    expect(await findMessage('status', 'Logged Dishes')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/10/complete')).toEqual([
      { quantity: 1, completedAt: new Date('2026-12-01T09:30').toISOString() },
    ])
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
    routes['POST /api/tasks/16/complete'] = {
      status: 201,
      body: { completion: { id: 99, task: lift, option: lift.options[1], pointsEarned: 4 } },
    }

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
    expect(screen.getByText('No chores match.')).toBeInTheDocument()
  })
})

describe('the log sheet', () => {
  function optionNames(container) {
    return within(container)
      .getAllByRole('button', { name: /pts$/ })
      .map((button) => button.getAttribute('aria-label'))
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
    const search = within(sheet).getByRole('searchbox', { name: 'Search options' })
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

  it('lets a member add a new option, sends no points, and logs it', async () => {
    const clock = fakeClock()
    const { routes, fetchMock, user } = setUp({ tasks: [meal] })
    const taco = { id: 60, label: 'Taco Tuesday', points: 2, isActive: true, lastLoggedAt: null }
    routes['POST /api/tasks/18/options'] = { status: 201, body: { option: taco } }
    routes['POST /api/tasks/18/complete'] = {
      status: 201,
      body: { completion: { id: 99, task: meal, option: taco, pointsEarned: 2 } },
    }

    const sheet = await openSheet(user, clock, 'Make dinner')
    // The search text is the new name to start with.
    await user.type(
      within(sheet).getByRole('searchbox', { name: 'Search options' }),
      ' Taco Tuesday ',
    )
    await user.click(within(sheet).getByRole('button', { name: '+ Add new' }))
    const field = within(sheet).getByLabelText('New option')
    expect(field).toHaveFocus()
    expect(field).toHaveValue('Taco Tuesday')
    routes['GET /api/tasks'] = { body: { tasks: [{ ...meal, options: [...meal.options, taco] }] } }
    await user.click(within(sheet).getByRole('button', { name: 'Add and log' }))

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

  it('refuses an option that is there already, before the API sees it', async () => {
    const clock = fakeClock()
    const { fetchMock, user } = setUp({ tasks: [meal] })

    const sheet = await openSheet(user, clock, 'Make dinner')
    await user.click(within(sheet).getByRole('button', { name: '+ Add new' }))
    await user.type(within(sheet).getByLabelText('New option'), 'pasta{Enter}')

    expect(
      await findMessage('alert', 'Each option needs its own name. "pasta" is used twice.'),
    ).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/18/options')).toHaveLength(0)
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/18/complete')).toHaveLength(0)
  })

  it('shows a meal chore with no dishes yet at its points, and its first dish logs', async () => {
    const clock = fakeClock()
    const emptyMeal = { ...meal, priority: 'medium', options: [] }
    const { routes, fetchMock, user } = setUp({ tasks: [emptyMeal] })
    const tacos = { id: 61, label: 'Tacos', points: 2, isActive: true, lastLoggedAt: null }
    routes['POST /api/tasks/18/options'] = { status: 201, body: { option: tacos } }
    routes['POST /api/tasks/18/complete'] = {
      status: 201,
      body: { completion: { id: 99, task: emptyMeal, option: tacos, pointsEarned: 4 } },
    }

    // A first dish gets the chore's 2 points, x 2 for medium.
    expect(await screen.findByRole('button', { name: 'Log Make dinner' })).toHaveTextContent(
      '4 pts',
    )
    const sheet = await openSheet(user, clock, 'Make dinner')
    expect(within(sheet).queryByText('Pick one to log.')).not.toBeInTheDocument()
    expect(within(sheet).queryByRole('searchbox')).not.toBeInTheDocument()
    expect(within(sheet).queryAllByRole('button', { name: /pts$/ })).toEqual([])

    await user.click(within(sheet).getByRole('button', { name: '+ Add new' }))
    await user.type(within(sheet).getByLabelText('New option'), 'Tacos')
    routes['GET /api/tasks'] = { body: { tasks: [{ ...emptyMeal, options: [tacos] }] } }
    await user.click(within(sheet).getByRole('button', { name: 'Add and log' }))

    expect(await findMessage('status', 'Logged Make dinner: Tacos, +4 pts')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/18/options')).toEqual([{ label: 'Tacos' }])
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/18/complete')).toEqual([
      { quantity: 1, selectedOptionId: 61 },
    ])
  })

  it('offers no new option on a chore where members do not add them', async () => {
    const clock = fakeClock()
    const { user } = setUp()

    const sheet = await openSheet(user, clock, 'Gym')

    expect(within(sheet).queryByRole('button', { name: /^\+ Add/ })).not.toBeInTheDocument()
  })
})

// The undo buttons in the list show once "Last 7 days" is open.
async function openLogs(user) {
  await user.click(await screen.findByRole('button', { name: 'Last 7 days' }))
}

describe('last 7 days', () => {
  // The API sends this name for an account that was deleted.
  it('shows the log of a deleted account as "Deleted member", with its points', async () => {
    const deletedMember = { id: 7, username: 'Deleted member' }
    const { user } = setUp({ logs: [makeLog(1, deletedMember, 30)] })
    await openLogs(user)

    const row = (await screen.findByText('Deleted member')).closest('li')
    expect(row).toHaveTextContent('Deleted member Dishes')
    expect(row).toHaveTextContent('+4 pts')
  })
})

describe('undo', () => {
  it('a member can undo only their own logs from the last 24 hours', async () => {
    const { user } = setUp({
      logs: [makeLog(1, alpInFlat, 1), makeLog(2, mia, 1), makeLog(3, alpInFlat, 25)],
    })
    await openLogs(user)

    expect(await screen.findByText('Mia')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Undo/ })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Undo Dishes by Alp' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument()
  })

  it("an admin removes someone else's log only after a confirm", async () => {
    const { routes, fetchMock, user } = setUp({
      user: { ...alpInFlat, role: 'admin' },
      logs: [makeLog(1, alpInFlat, 1), makeLog(2, mia, 1), makeLog(3, mia, 25)],
    })
    routes['DELETE /api/completions/2'] = { body: { message: 'Completion deleted.' } }
    await openLogs(user)

    // Your own log keeps one-tap Undo.
    expect(await screen.findByRole('button', { name: 'Undo Dishes by Alp' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Undo Dishes by Mia' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Remove/ })).toHaveLength(1)

    const remove = screen.getByRole('button', { name: 'Remove Dishes by Mia' })
    await user.click(remove)
    expect(screen.getByText("Remove Mia's Dishes? They lose 4 pts.")).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(remove).toHaveFocus()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/2')).toEqual([])

    await user.click(remove)
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    await waitFor(() => expect(logsLoadCount(fetchMock)).toBe(2))
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/2')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Last 7 days' })).toHaveFocus()
  })

  it('undo deletes the log and loads the list again', async () => {
    const { routes, fetchMock, user } = setUp({ logs: [makeLog(1, alpInFlat, 1)] })
    routes['DELETE /api/completions/1'] = { body: { message: 'Completion deleted.' } }
    await openLogs(user)

    await user.click(await screen.findByRole('button', { name: 'Undo Dishes by Alp' }))

    await waitFor(() => expect(logsLoadCount(fetchMock)).toBe(2))
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/1')).toHaveLength(1)
  })

  it('the message after a log has its own Undo, then says what was undone', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    routes['DELETE /api/completions/99'] = { body: { message: 'Completion deleted.' } }

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))
    expect(await findMessage('status', 'Logged Dishes, +4 pts')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Undo' }))

    expect(await findMessage('status', 'Undid Dishes.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/99')).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
    const close = screen.getByRole('button', { name: 'Close the message' })
    expect(close).toHaveFocus()

    await user.click(close)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(screen.getByRole('heading', { name: 'Chores' })).toHaveFocus()
  })

  // jsdom runs no CSS animations: animationEnd stands in for the 8 seconds.
  function countdownRing() {
    return document.querySelector('.countdown-ring')
  }

  it('the message closes itself when the ring runs out, after a log and after an undo', async () => {
    const clock = fakeClock()
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    routes['DELETE /api/completions/99'] = { body: { message: 'Completion deleted.' } }

    const logDishes = await screen.findByRole('button', { name: 'Log Dishes' })
    await user.click(logDishes)
    expect(await findMessage('status', 'Logged Dishes, +4 pts')).toBeInTheDocument()
    fireEvent.animationEnd(countdownRing())
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(logDishes).toHaveFocus()

    clock.pass(1000)
    await user.click(logDishes)
    await user.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await findMessage('status', 'Undid Dishes.')).toBeInTheDocument()
    fireEvent.animationEnd(countdownRing())
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    // The focus was on Close, in the message: it moves to the heading.
    expect(screen.getByRole('heading', { name: 'Chores' })).toHaveFocus()
  })

  it('a tap on the message keeps it open, until the next log', async () => {
    const clock = fakeClock()
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))
    await user.click(await findMessage('status', 'Logged Dishes, +4 pts'))

    expect(countdownRing()).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('Logged Dishes, +4 pts')

    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4, 100)
    clock.pass(1000)
    await user.click(screen.getByRole('button', { name: 'Log Dishes' }))
    await waitFor(() => expect(countdownRing()).not.toBeNull())
  })

  it('the message stays open with the error when Undo fails', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    routes['DELETE /api/completions/99'] = {
      status: 403,
      body: { error: 'Only the person who logged it or an admin can delete it.' },
    }

    await user.click(await screen.findByRole('button', { name: 'Log Dishes' }))
    await user.click(await screen.findByRole('button', { name: 'Undo' }))

    expect(
      await findMessage('status', 'Only the person who logged it or an admin can delete it.'),
    ).toBeInTheDocument()
    expect(countdownRing()).toBeNull()
    expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus()
  })

  it('the message has no Undo once the same log is undone in "Last 7 days"', async () => {
    const { routes, user } = setUp()
    routes['POST /api/tasks/10/complete'] = completionFor(dishes, 4)
    routes['DELETE /api/completions/99'] = { body: { message: 'Completion deleted.' } }

    const logDishes = await screen.findByRole('button', { name: 'Log Dishes' })
    // The list loads again after the log, and then holds it.
    routes['GET /api/completions?days=7'] = { body: { completions: [makeLog(99, alpInFlat, 0)] } }
    await user.click(logDishes)
    expect(await findMessage('status', 'Logged Dishes, +4 pts')).toBeInTheDocument()
    await openLogs(user)
    await user.click(await screen.findByRole('button', { name: 'Undo Dishes by Alp' }))

    expect(await findMessage('status', 'Undid Dishes.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  })
})
