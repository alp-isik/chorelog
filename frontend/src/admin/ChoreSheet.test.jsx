// The sheet to add or edit a chore, opened from the list in edit mode on Chores,
// through the whole app with a fake API.

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { saveToken } from '../api/request'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies, sentIds } from '../test/helpers'

const admin = { ...alpInFlat, role: 'admin' }
const kitchen = { id: 1, name: 'Kitchen' }

const dishes = {
  id: 10,
  name: 'Dishes',
  basePoints: 2,
  priority: 'medium',
  hasOptions: false,
  requiresComment: false,
  membersAddOptions: false,
  category: kitchen,
  options: [],
}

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
  ],
}

function setUp(tasks = [dishes, gym]) {
  saveToken('tok')
  const routes = {
    'GET /api/auth/me': { body: { user: admin } },
    'GET /api/tasks': { body: { tasks } },
    'GET /api/tasks/archived': { body: { tasks: [] } },
    'GET /api/categories': { body: { categories: [kitchen] } },
  }
  const fetchMock = mockApi(routes)
  renderApp('/')
  return { routes, fetchMock, user: userEvent.setup() }
}

// Taps the pencil of the list, then "Add a chore" at its end, under Other.
async function openNewSheet(user) {
  await user.click(await screen.findByRole('button', { name: 'Edit list' }))
  await user.click(await screen.findByRole('button', { name: 'Add a chore' }))
}

// Taps the pencil of the list, then the one of the chore.
async function openEditSheet(user, name) {
  await user.click(await screen.findByRole('button', { name: 'Edit list' }))
  await user.click(screen.getByRole('button', { name: `Edit ${name}` }))
}

// Opens the list to pick from in the add form. Every chore has points first.
async function openNewList(user, points = '6') {
  await user.type(await screen.findByLabelText('Points'), points)
  await user.click(screen.getByLabelText('Has a list to pick from'))
}

describe('adding a chore', () => {
  it('gives a dinner without a list of its own the kinds of dinner', async () => {
    const { routes, fetchMock, user } = setUp()
    await openNewSheet(user)
    routes['POST /api/tasks'] = { status: 201, body: { task: { id: 30, name: 'Lage middag' } } }

    await user.type(await screen.findByLabelText('Name'), 'Lage middag')
    const kinds = screen.getByRole('checkbox', { name: 'Ask what the dinner was' })
    expect(kinds).toBeChecked()
    expect(kinds).toHaveAccessibleDescription(/^Kinds like Pasta and Soup/)
    await user.type(screen.getByLabelText('Points'), '2')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Lage middag.')
    expect(sentBodies(fetchMock, 'POST', '/api/tasks')).toEqual([
      expect.objectContaining({
        basePoints: 2,
        hasOptions: true,
        membersAddOptions: true,
        withKinds: true,
        options: [],
      }),
    ])
  })

  it('a chore that only has the word dinner in it says no to the kinds with one tap', async () => {
    const { routes, fetchMock, user } = setUp()
    await openNewSheet(user)
    const added = { task: { id: 30, name: 'Clean up after dinner' } }
    routes['POST /api/tasks'] = { status: 201, body: added }

    await user.type(await screen.findByLabelText('Name'), 'Clean up after dinner')
    await user.type(screen.getByLabelText('Points'), '2')
    await user.click(screen.getByRole('checkbox', { name: 'Ask what the dinner was' }))
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Clean up after dinner.')
    const [body] = sentBodies(fetchMock, 'POST', '/api/tasks')
    expect(body).toMatchObject({ basePoints: 2, hasOptions: false })
    expect(body).not.toHaveProperty('withKinds')
  })

  it('asks about the kinds only for a dinner without a list of its own', async () => {
    const { user } = setUp()
    await openNewSheet(user)
    const kinds = () => screen.queryByRole('checkbox', { name: 'Ask what the dinner was' })

    const name = await screen.findByLabelText('Name')
    await user.type(name, 'Vacuum')
    expect(kinds()).not.toBeInTheDocument()
    await user.clear(name)
    await user.type(name, 'Make dinner')
    expect(kinds()).toBeInTheDocument()
    await user.click(screen.getByLabelText('Has a list to pick from'))
    expect(kinds()).not.toBeInTheDocument()
  })

  it('sends a fixed-points chore in one POST, then closes and says what it added', async () => {
    const { routes, fetchMock, user } = setUp()
    await openNewSheet(user)
    routes['POST /api/tasks'] = { status: 201, body: { task: { id: 30, name: 'Vacuum' } } }

    await user.type(await screen.findByLabelText('Name'), ' Vacuum ')
    await user.selectOptions(screen.getByLabelText('Category'), 'Kitchen')
    await user.type(screen.getByLabelText('Points'), '3')
    await user.click(screen.getByLabelText('High ×3'))
    await user.click(screen.getByLabelText('Needs a note when logged'))
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    expect(await findMessage('status', 'Added Vacuum.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks')).toEqual([
      {
        name: 'Vacuum',
        categoryId: 1,
        priority: 'high',
        requiresComment: true,
        basePoints: 3,
        hasOptions: false,
      },
    ])
  })

  it('sends "No category" as null', async () => {
    const { routes, fetchMock, user } = setUp()
    await openNewSheet(user)
    routes['POST /api/tasks'] = { status: 201, body: { task: { id: 30, name: 'Vacuum' } } }

    await user.type(await screen.findByLabelText('Name'), 'Vacuum')
    await user.type(screen.getByLabelText('Points'), '0')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Vacuum.')
    expect(sentBodies(fetchMock, 'POST', '/api/tasks')[0].categoryId).toBeNull()
  })

  it('sends a chore with a list, where a name without points gets the points of the chore', async () => {
    const { routes, fetchMock, user } = setUp()
    await openNewSheet(user)
    routes['POST /api/tasks'] = { status: 201, body: { task: { id: 30, name: 'Vacuum' } } }

    await openNewList(user)
    await user.type(screen.getByLabelText('Name'), 'Gym')
    await user.type(screen.getByLabelText('Name 1'), 'Push')
    await user.type(screen.getByLabelText('Points 1'), '4')
    await user.type(screen.getByLabelText('Name 2'), 'Pull')
    // Pull gets the points of the chore, and the third row stays empty.
    await user.click(screen.getByRole('button', { name: 'Add a row' }))
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Vacuum.')
    const [body] = sentBodies(fetchMock, 'POST', '/api/tasks')
    // The chore's own points are kept for the day when everyone may add to the list.
    expect(body).toMatchObject({ hasOptions: true, membersAddOptions: false, basePoints: 6 })
    expect(body.options).toEqual([
      { label: 'Push', points: 4 },
      { label: 'Pull', points: 6 },
    ])
  })

  it('sends a chore where everyone adds to the list with an empty list, but only then', async () => {
    const { routes, fetchMock, user } = setUp()
    await openNewSheet(user)
    routes['POST /api/tasks'] = { status: 201, body: { task: { id: 31, name: 'Make dinner' } } }

    await openNewList(user, '2')
    await user.type(screen.getByLabelText('Name'), 'Make dinner')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    expect(await findMessage('alert', 'Put at least one name on the list.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks')).toHaveLength(0)

    await user.click(screen.getByLabelText('Everyone can add to the list, like a new dish'))
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Make dinner.')
    const [body] = sentBodies(fetchMock, 'POST', '/api/tasks')
    expect(body).toMatchObject({ hasOptions: true, membersAddOptions: true, basePoints: 2 })
    expect(body.options).toEqual([])
  })

  it('starts with the name, and shows the list to pick from only after a tap', async () => {
    const { user } = setUp()
    await openNewSheet(user)

    const sheet = await screen.findByRole('dialog', { name: 'Add a chore' })
    await within(sheet).findByLabelText('Name')
    const fields = [...sheet.querySelectorAll('input, select')].map((f) => f.labels[0].textContent)
    expect(fields).toEqual([
      'Name',
      'Category',
      'Points',
      'Low ×1',
      'Medium ×2',
      'High ×3',
      'Needs a note when logged',
      'Has a list to pick from',
    ])

    await user.click(within(sheet).getByLabelText('Has a list to pick from'))
    expect(within(sheet).getByLabelText('Name 1')).toBeInTheDocument()
  })

  it('shows the total while you type and pick', async () => {
    const { user } = setUp()
    await openNewSheet(user)
    await screen.findByLabelText('Name')
    const priority = screen.getByRole('group', { name: 'Priority' })
    const total = priority.querySelector('output')
    expect(total).toBeEmptyDOMElement()

    // 3 points x 3 for high.
    await user.type(screen.getByLabelText('Points'), '3')
    await user.click(screen.getByLabelText('High ×3'))
    expect(total).toHaveTextContent('= 9 pts')

    // A list with one at 5 points and one at the chore's 3.
    await user.click(screen.getByLabelText('Has a list to pick from'))
    expect(total).toHaveTextContent('= 9 pts')
    await user.type(screen.getByLabelText('Name 1'), 'Push')
    await user.type(screen.getByLabelText('Points 1'), '5')
    await user.type(screen.getByLabelText('Name 2'), 'Pull')
    expect(total).toHaveTextContent('= 9–15 pts')

    await user.click(screen.getByLabelText('Has a list to pick from'))
    await user.clear(screen.getByLabelText('Points'))
    await user.type(screen.getByLabelText('Points'), '0')
    expect(total).toHaveTextContent('Just counted')
    await user.type(screen.getByLabelText('Points'), '.5')
    expect(total).toBeEmptyDOMElement()
  })

  it('stops a blank name before the API sees it', async () => {
    const { fetchMock, user } = setUp()
    await openNewSheet(user)

    // Only spaces passes the browser's "required" check, so the page checks it.
    await user.type(await screen.findByLabelText('Name'), '   ')
    await user.type(screen.getByLabelText('Points'), '2')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    expect(await screen.findByText('Give the chore a name.')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Give the chore a name.')

    expect(sentBodies(fetchMock, 'POST', '/api/tasks')).toHaveLength(0)
  })

  it('takes at most 100 points, to keep the points fair', async () => {
    const { routes, fetchMock, user } = setUp()
    await openNewSheet(user)
    routes['POST /api/tasks'] = { status: 201, body: { task: { id: 30, name: 'Vacuum' } } }

    await user.type(await screen.findByLabelText('Name'), 'Vacuum')
    await user.type(screen.getByLabelText('Points'), '101')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    expect(screen.getByLabelText('Points')).toBeInvalid()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks')).toHaveLength(0)

    await user.clear(screen.getByLabelText('Points'))
    await user.type(screen.getByLabelText('Points'), '100')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    await findMessage('status', 'Added Vacuum.')
    expect(sentBodies(fetchMock, 'POST', '/api/tasks')[0].basePoints).toBe(100)
  })

  it('takes at most 100 points for an option', async () => {
    const { fetchMock, user } = setUp()
    await openNewSheet(user)

    await openNewList(user)
    await user.type(screen.getByLabelText('Name'), 'Gym')
    await user.type(screen.getByLabelText('Name 1'), 'Push')
    await user.type(screen.getByLabelText('Points 1'), '101')
    await user.type(screen.getByLabelText('Name 2'), 'Pull')
    await user.type(screen.getByLabelText('Points 2'), '6')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    expect(screen.getByLabelText('Points 1')).toBeInvalid()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks')).toHaveLength(0)
  })

  it('refuses two options with the same name, also in other case and with spaces', async () => {
    const { fetchMock, user } = setUp()
    await openNewSheet(user)

    await openNewList(user)
    await user.type(screen.getByLabelText('Name'), 'Gym')
    await user.type(screen.getByLabelText('Name 1'), 'Push')
    await user.type(screen.getByLabelText('Points 1'), '4')
    await user.type(screen.getByLabelText('Name 2'), ' push ')
    await user.type(screen.getByLabelText('Points 2'), '6')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    expect(await findMessage('alert', '"push" is on the list already.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks')).toHaveLength(0)
  })

  it('marks the option field that is wrong, for screen readers', async () => {
    const { user } = setUp()
    await openNewSheet(user)

    await openNewList(user)
    await user.type(screen.getByLabelText('Name'), 'Gym')
    await user.type(screen.getByLabelText('Name 1'), 'Push')
    await user.type(screen.getByLabelText('Points 1'), '4')
    await user.type(screen.getByLabelText('Name 2'), 'Push')
    await user.type(screen.getByLabelText('Points 2'), '6')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    const message = await findMessage('alert', '"Push" is on the list already.')
    const secondName = screen.getByLabelText('Name 2')
    expect(secondName).toHaveAttribute('aria-invalid', 'true')
    expect(secondName).toHaveAttribute('aria-describedby', message.id)
    expect(screen.getByLabelText('Name 1')).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('drops the option error when an option is removed', async () => {
    const { user } = setUp()
    await openNewSheet(user)

    await openNewList(user)
    await user.type(screen.getByLabelText('Name'), 'Gym')
    await user.type(screen.getByLabelText('Name 1'), 'Push')
    await user.type(screen.getByLabelText('Points 1'), '4')
    await user.type(screen.getByLabelText('Name 2'), 'Push')
    await user.type(screen.getByLabelText('Points 2'), '6')
    await user.click(screen.getByRole('button', { name: 'Add a row' }))
    await user.type(screen.getByLabelText('Name 3'), 'Legs')
    await user.type(screen.getByLabelText('Points 3'), '5')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    await findMessage('alert', '"Push" is on the list already.')

    await user.click(screen.getByRole('button', { name: 'Remove row 1' }))

    expect(screen.getByLabelText('Name 2')).toHaveValue('Legs')
    expect(screen.getByLabelText('Name 2')).not.toHaveAttribute('aria-invalid', 'true')
  })

  it.each(['1.5', '1,5', '-2'])('refuses %s points, and keeps what was typed', async (typed) => {
    const { fetchMock, user } = setUp()
    await openNewSheet(user)

    await user.type(await screen.findByLabelText('Name'), 'Vacuum')
    await user.type(screen.getByLabelText('Points'), typed)
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    expect(
      await findMessage('alert', 'Points must be a whole number from 0 to 100.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Points')).toHaveValue(typed)
    expect(screen.getByLabelText('Points')).toBeInvalid()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks')).toHaveLength(0)
  })

  it('sends the same id when the answer got lost and the person tries again', async () => {
    const { routes, fetchMock, user } = setUp()
    await openNewSheet(user)
    routes['POST /api/tasks'] = () => {
      throw new TypeError('Failed to fetch')
    }
    await user.type(await screen.findByLabelText('Name'), 'Vacuum')
    await user.type(screen.getByLabelText('Points'), '3')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    await findMessage('alert', "Can't reach ChoreLog")

    routes['POST /api/tasks'] = { status: 201, body: { task: { ...dishes, name: 'Vacuum' } } }
    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    await findMessage('status', 'Added Vacuum.')

    const [first, retry] = sentIds(fetchMock, '/api/tasks')
    expect(first).toBeTruthy()
    expect(retry).toBe(first)
  })

  it('a slow save leaves the next sheet open, with its text', async () => {
    const { routes, user } = setUp()
    await openNewSheet(user)
    let answer
    routes['POST /api/tasks'] = () => new Promise((resolve) => (answer = resolve))
    await user.type(await screen.findByLabelText('Name'), 'Vacuum')
    await user.type(screen.getByLabelText('Points'), '3')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: 'Throw away' }))

    await user.click(screen.getByRole('button', { name: 'Add a chore to Kitchen' }))
    await user.type(await screen.findByLabelText('Name'), 'Windows')
    answer({ status: 201, body: { task: { ...dishes, id: 12, name: 'Vacuum' } } })

    expect(await findMessage('status', 'Added Vacuum.')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Windows')
  })
})

describe('editing a chore', () => {
  it('opens with the saved values and sends only what changed, in one PATCH', async () => {
    const { routes, fetchMock, user } = setUp()
    await openEditSheet(user, 'Dishes')
    routes['PATCH /api/tasks/10'] = { body: { task: dishes } }

    const name = await screen.findByLabelText('Name')
    expect(name).toHaveValue('Dishes')
    expect(screen.getByLabelText('Category')).toHaveValue('1')
    expect(screen.getByLabelText('Medium ×2')).toBeChecked()
    await user.clear(screen.getByLabelText('Points'))
    await user.type(screen.getByLabelText('Points'), '5')
    await user.selectOptions(screen.getByLabelText('Category'), 'No category')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await findMessage('status', 'Saved Dishes.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/10')).toEqual([
      { categoryId: null, basePoints: 5 },
    ])
  })

  it('keeps the typed text when the list fails to load again', async () => {
    const { routes, user } = setUp()
    await openEditSheet(user, 'Gym')
    routes['PATCH /api/tasks/11'] = { status: 404, body: { error: 'This chore is gone already.' } }
    const name = await screen.findByRole('textbox', { name: 'Name' })
    await user.type(name, ' at home')

    routes['GET /api/tasks'] = { status: 503, body: { error: 'The database is down.' } }
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await findMessage('alert', 'This chore is gone already.')

    expect(name).toBeInTheDocument()
    expect(name).toHaveValue('Gym at home')
  })

  it('has no names of the list: it says where they change', async () => {
    const { user } = setUp()
    await openEditSheet(user, 'Gym')

    expect(await screen.findByText(/tap its check, then the pencil\.$/)).toBeInTheDocument()
    expect(within(screen.getByRole('dialog')).getAllByRole('textbox')).toHaveLength(1)
  })

  it('counts a name that follows the chore with the points typed so far', async () => {
    const meal = {
      ...gym,
      basePoints: 2,
      membersAddOptions: true,
      options: [
        { id: 5, label: 'Pasta', points: 2, followsPoints: true, isActive: true },
        { id: 6, label: 'Feast', points: 9, followsPoints: false, isActive: true },
      ],
    }
    const { user } = setUp([meal])
    await openEditSheet(user, 'Gym')

    const points = await screen.findByLabelText('Points')
    expect(screen.getByText('= 2–9 pts')).toBeInTheDocument()
    await user.clear(points)
    await user.type(points, '4')

    expect(screen.getByText('= 4–9 pts')).toBeInTheDocument()
  })

  it('tells a save that failed after the person went to another page', async () => {
    const { routes, user } = setUp()
    await openEditSheet(user, 'Dishes')
    let answer
    routes['PATCH /api/tasks/10'] = () => new Promise((resolve) => (answer = resolve))
    await user.type(await screen.findByLabelText('Name'), ' and pans')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: 'Throw away' }))
    await user.click(screen.getByRole('link', { name: 'Stats' }))
    await screen.findByRole('heading', { level: 1, name: 'Stats' })

    answer({ status: 503, body: { error: 'The database is down.' } })

    expect(
      await findMessage('alert', 'Could not save Dishes and pans. The database is down.'),
    ).toBeInTheDocument()
  })

  it('shows the error and loads again on "Try again"', async () => {
    const { routes, user } = setUp()
    routes['GET /api/tasks'] = { status: 503, body: { error: 'The database is not available.' } }

    expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()
    routes['GET /api/tasks'] = { body: { tasks: [dishes] } }
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    await openEditSheet(user, 'Dishes')

    const sheet = await screen.findByRole('dialog', { name: 'Dishes' })
    expect(within(sheet).getByLabelText('Name')).toHaveValue('Dishes')
  })

  it('says so when the categories did not load, and keeps the chore editable', async () => {
    const { routes, user } = setUp()
    routes['GET /api/categories'] = {
      status: 503,
      body: { error: 'The database is not available.' },
    }
    await openEditSheet(user, 'Dishes')

    expect(
      await findMessage('alert', "The categories did not load, so the category can't be picked"),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Dishes')

    routes['GET /api/categories'] = { body: { categories: [kitchen] } }
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('option', { name: 'Kitchen' })).toBeInTheDocument()
  })

  it('says so when someone else archived the chore meanwhile', async () => {
    const { routes, user } = setUp()
    await openEditSheet(user, 'Dishes')
    routes['PATCH /api/tasks/10'] = { status: 404, body: { error: 'This chore is gone already.' } }
    routes['GET /api/tasks'] = { body: { tasks: [gym] } }
    await user.type(await screen.findByLabelText('Name'), ' and pans')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    const sheet = await screen.findByRole('dialog', { name: 'Edit chore' })
    expect(await within(sheet).findByText('Not here. It may be archived.')).toBeInTheDocument()
  })

  it('opens from the pencil on the list, and gives the focus back to it on close', async () => {
    const { user } = setUp()

    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
    const pencil = screen.getByRole('button', { name: 'Edit Dishes' })
    await user.click(pencil)
    const sheet = screen.getByRole('dialog', { name: 'Dishes' })
    await user.click(within(sheet).getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(pencil).toHaveFocus()
  })

  it('opens "Add a chore" with the category of its place in the list', async () => {
    const { user } = setUp()

    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
    await user.click(await screen.findByRole('button', { name: 'Add a chore to Kitchen' }))

    const sheet = screen.getByRole('dialog', { name: 'Add a chore' })
    expect(within(sheet).getByLabelText('Category')).toHaveValue('1')
  })

  it('lets everyone add to the list of a chore, at points the admin sets', async () => {
    const { routes, fetchMock, user } = setUp()
    await openEditSheet(user, 'Gym')
    routes['PATCH /api/tasks/11'] = { body: { task: gym } }

    const everyone = await screen.findByLabelText('Everyone can add to the list, like a new dish')
    // Only the options have points until then.
    expect(screen.queryByRole('textbox', { description: /without a pick/ })).toBeNull()
    await user.click(everyone)
    const points = screen.getByRole('textbox', { description: /^For a log without a pick/ })
    await user.clear(points)
    await user.type(points, '2')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await findMessage('status', 'Saved Gym.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/11')).toEqual([
      { membersAddOptions: true, basePoints: 2 },
    ])
  })
})
