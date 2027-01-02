// The sheet to add or edit a chore, opened from the list in edit mode on Chores,
// through the whole app with a fake API.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies, sentIds } from '../test/helpers'
import { flatHome } from '../test/homes'
import { IDEAS } from './newChoreIdeas'

const admin = { ...alpInFlat, role: 'admin' }
const kitchen = { id: 1, name: 'Kitchen' }

const dishes = {
  id: 10,
  name: 'Dishes',
  basePoints: 2,
  priority: 'medium',
  hasOptions: false,
  requiresNote: false,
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
  requiresNote: false,
  membersAddOptions: false,
  category: null,
  options: [
    { id: 5, label: 'Push', points: 4, isActive: true },
    { id: 6, label: 'Pull', points: 6, isActive: true },
    { id: 7, label: 'Legs', points: 9, isActive: false },
  ],
}

function setUp(chores = [dishes, gym]) {
  markLogin()
  const routes = {
    'GET /api/auth/me': { body: { user: admin } },
    'GET /api/chores': { body: { chores } },
    'GET /api/chores/archived': { body: { chores: [] } },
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

describe('the ideas for a new chore', () => {
  const ideas = () => screen.getByRole('group', { name: 'Or pick an idea' })
  const ideaNames = () =>
    within(ideas())
      .getAllByRole('button')
      .map((button) => button.textContent)

  async function openInKitchen(user) {
    await openNewSheet(user)
    await user.selectOptions(await screen.findByLabelText('Where is it done?'), 'Kitchen')
  }

  it('fills in the form with one tap, and everything can still change', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/chores'] = { status: 201, body: { chore: { id: 30, name: 'Set the table' } } }
    await openInKitchen(user)

    await user.click(within(ideas()).getByRole('button', { name: 'Set the table' }))
    expect(screen.getByLabelText('Name')).toHaveValue('Set the table')
    expect(screen.getByLabelText('Points')).toHaveValue('1')
    expect(screen.getByLabelText('Medium ×2')).toBeChecked()
    expect(within(ideas()).getByRole('button', { pressed: true })).toHaveTextContent(
      'Set the table',
    )
    await user.clear(screen.getByLabelText('Points'))
    await user.type(screen.getByLabelText('Points'), '2')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Set the table.')
    expect(sentBodies(fetchMock, 'POST', '/api/chores')).toMatchObject([
      { name: 'Set the table', categoryId: 1, basePoints: 2, priority: 'medium' },
    ])
  })

  it('takes it all back with a second tap', async () => {
    const { user } = setUp()
    await openInKitchen(user)
    const stove = within(ideas()).getByRole('button', { name: 'Clean the stove' })

    await user.click(stove)
    await user.click(stove)

    expect(screen.getByLabelText('Name')).toHaveValue('')
    expect(screen.getByLabelText('Points')).toHaveValue('')
    expect(screen.getByLabelText('Where is it done?')).toHaveDisplayValue('Kitchen')
  })

  it('stay while you type a name of your own, also one that the list has', async () => {
    const { user } = setUp()
    await openInKitchen(user)
    await waitFor(() => expect(ideas()).not.toHaveClass('invisible'))
    const before = ideaNames()

    await user.type(screen.getByLabelText('Name'), 'Dishes')
    expect(await findMessage('status', 'You have this under Kitchen.')).toBeInTheDocument()
    expect(ideaNames()).toEqual(before)
    // jsdom has no Tailwind: the class is what would hide them.
    expect(ideas()).not.toHaveClass('invisible')
  })

  it('a tap takes the place of what you typed, and a second tap brings all of it back', async () => {
    const { user } = setUp()
    await openInKitchen(user)
    await user.type(screen.getByLabelText('Name'), 'Clean the attic')
    await user.type(screen.getByLabelText('Points'), '4')
    await user.selectOptions(screen.getByLabelText('Where is it done?'), 'Other')
    await user.click(screen.getByLabelText('Has a list to pick from'))
    await user.type(screen.getByLabelText('Name 1'), 'Floor')
    const idea = (name) => within(ideas()).getByRole('button', { name })

    await user.click(idea('Clean the stove'))
    expect(screen.getByLabelText('Name')).toHaveValue('Clean the stove')
    expect(screen.getByLabelText('Where is it done?')).toHaveDisplayValue('Kitchen')
    expect(screen.getByLabelText('Has a list to pick from')).not.toBeChecked()

    // Another idea in between does not count as typed.
    await user.click(idea('Set the table'))
    await user.click(idea('Set the table'))
    expect(screen.getByLabelText('Name')).toHaveValue('Clean the attic')
    expect(screen.getByLabelText('Points')).toHaveValue('4')
    expect(screen.getByLabelText('Where is it done?')).toHaveDisplayValue('Other')
    expect(screen.getByLabelText('Name 1')).toHaveValue('Floor')
    expect(within(ideas()).queryByRole('button', { pressed: true })).not.toBeInTheDocument()
  })

  it('leave nothing behind when the home has all of them', async () => {
    const all = IDEAS.dining.map(({ name }, index) => ({ ...dishes, id: 40 + index, name }))
    const { routes, user } = setUp(all)
    routes['GET /api/categories'] = { body: { categories: [kitchen, { id: 2, name: 'Dining' }] } }
    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
    await user.click(await screen.findByRole('button', { name: 'Add a chore to Kitchen' }))
    await user.selectOptions(await screen.findByLabelText('Where is it done?'), 'Dining')

    expect(screen.queryByRole('group', { name: 'Or pick an idea' })).not.toBeInTheDocument()
    expect(screen.queryByText('Or pick an idea')).not.toBeInTheDocument()
  })

  it('shows 5 and the next ones, without what the list or the archive has', async () => {
    const { routes, user } = setUp([{ ...dishes, name: 'Clean the stove' }, gym])
    const archived = [{ ...dishes, id: 12, name: 'Set the table' }]
    routes['GET /api/chores/archived'] = { body: { chores: archived } }
    await openInKitchen(user)

    await waitFor(() => expect(ideas()).not.toHaveClass('invisible'))
    expect(ideaNames()).toEqual([
      'Throw out old food',
      'Clean the microwave',
      'Empty the food waste',
      'Descale the kettle',
      'Clear the table',
      'More ideas',
    ])
    await user.click(screen.getByRole('button', { name: 'More ideas' }))
    // Four are left. The first one again keeps "More ideas" in its place.
    expect(ideaNames()).toEqual([
      'Pack the lunches',
      'Clean the coffee machine',
      'Wipe the cupboards',
      'Clean the kitchen fan',
      'Throw out old food',
      'More ideas',
    ])
    expect(within(ideas()).getByRole('status')).toHaveTextContent(/^Pack the lunches, /)
    expect(screen.getByRole('button', { name: 'More ideas' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'More ideas' }))
    expect(ideaNames()[0]).toBe('Throw out old food')
  })

  it('brings the list of the gym, and the ideas stay where they were', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/chores'] = { status: 201, body: { chore: { id: 30, name: 'Gym time' } } }
    await openNewSheet(user)
    const before = ideaNames()

    await user.click(within(ideas()).getByRole('button', { name: 'Gym time' }))
    expect(ideaNames()).toEqual(before)
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Gym time.')
    const [body] = sentBodies(fetchMock, 'POST', '/api/chores')
    expect(body).toMatchObject({ hasOptions: true, membersAddOptions: true, basePoints: 5 })
    expect(body.options.map(({ label }) => label)).toEqual(['Push', 'Pull', 'Legs', 'Cardio'])
  })

  it('are not there when a search gave the name', async () => {
    const { user } = setUp()
    await user.click(await screen.findByRole('button', { name: 'Search chores' }))
    await user.type(await screen.findByRole('searchbox'), 'litter')
    await user.click(await screen.findByRole('button', { name: 'Add "litter"' }))

    expect(await screen.findByLabelText('Name')).toHaveValue('litter')
    expect(screen.queryByRole('group', { name: 'Or pick an idea' })).not.toBeInTheDocument()
  })
})

describe('adding a chore', () => {
  it('gives a dinner without a list of its own the kinds of dinner', async () => {
    const { routes, fetchMock, user } = setUp()
    await openNewSheet(user)
    routes['POST /api/chores'] = { status: 201, body: { chore: { id: 30, name: 'Lage middag' } } }

    await user.type(await screen.findByLabelText('Name'), 'Lage middag')
    const kinds = screen.getByRole('checkbox', { name: 'Ask what the dinner was' })
    expect(kinds).toBeChecked()
    expect(kinds).toHaveAccessibleDescription(/^Kinds like Pasta and Soup/)
    await user.type(screen.getByLabelText('Points'), '2')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Lage middag.')
    expect(sentBodies(fetchMock, 'POST', '/api/chores')).toEqual([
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
    const added = { chore: { id: 30, name: 'Clean up after dinner' } }
    routes['POST /api/chores'] = { status: 201, body: added }

    await user.type(await screen.findByLabelText('Name'), 'Clean up after dinner')
    await user.type(screen.getByLabelText('Points'), '2')
    await user.click(screen.getByRole('checkbox', { name: 'Ask what the dinner was' }))
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Clean up after dinner.')
    const [body] = sentBodies(fetchMock, 'POST', '/api/chores')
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
    routes['POST /api/chores'] = { status: 201, body: { chore: { id: 30, name: 'Vacuum' } } }

    await user.type(await screen.findByLabelText('Name'), ' Vacuum ')
    await user.selectOptions(screen.getByLabelText('Where is it done?'), 'Kitchen')
    await user.type(screen.getByLabelText('Points'), '3')
    await user.click(screen.getByLabelText('High ×3'))
    await user.click(screen.getByLabelText('Needs a note when logged'))
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    expect(await findMessage('status', 'Added Vacuum.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/chores')).toEqual([
      {
        name: 'Vacuum',
        categoryId: 1,
        priority: 'high',
        requiresNote: true,
        basePoints: 3,
        hasOptions: false,
      },
    ])
  })

  it('makes a category that is not there yet with the first chore in it', async () => {
    const { routes, fetchMock, user } = setUp()
    await openNewSheet(user)
    routes['POST /api/categories'] = { status: 201, body: { category: { id: 7, name: 'Pets' } } }
    routes['POST /api/chores'] = { status: 201, body: { chore: { id: 30, name: 'Feed the cat' } } }

    await user.type(await screen.findByLabelText('Name'), 'Feed the cat')
    await user.selectOptions(screen.getByLabelText('Where is it done?'), 'Pets')
    await user.type(screen.getByLabelText('Points'), '1')
    expect(sentBodies(fetchMock, 'POST', '/api/categories')).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Feed the cat.')
    expect(sentBodies(fetchMock, 'POST', '/api/categories')).toEqual([{ name: 'Pets' }])
    expect(sentBodies(fetchMock, 'POST', '/api/chores')).toMatchObject([{ categoryId: 7 }])
  })

  it('makes that category and the chore only once when an answer gets lost', async () => {
    const { routes, fetchMock, user } = setUp()
    await openNewSheet(user)
    routes['POST /api/categories'] = () => {
      routes['GET /api/categories'] = { body: { categories: [kitchen, { id: 7, name: 'Pets' }] } }
      routes['POST /api/categories'] = {
        status: 409,
        body: { error: 'A category with that name already exists.' },
      }
      throw new TypeError('Failed to fetch')
    }
    routes['POST /api/chores'] = { status: 201, body: { chore: { id: 30, name: 'Feed the cat' } } }
    await user.type(await screen.findByLabelText('Name'), 'Feed the cat')
    await user.selectOptions(screen.getByLabelText('Where is it done?'), 'Pets')
    await user.type(screen.getByLabelText('Points'), '1')

    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    expect(await findMessage('alert', "Can't reach ChoreLog.")).toBeInTheDocument()
    expect(screen.getByLabelText('Where is it done?')).toHaveValue('new Pets')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Feed the cat.')
    expect(sentBodies(fetchMock, 'POST', '/api/chores')).toMatchObject([{ categoryId: 7 }])
  })

  it('has only categories to pick in a home without rooms, the usual ones first', async () => {
    const { routes, user } = setUp()
    routes['GET /api/categories'] = {
      body: { categories: [{ id: 2, name: 'Garden' }, kitchen, { id: 5, name: 'trash' }] },
    }
    await openNewSheet(user)

    const where = await screen.findByLabelText('Where is it done?')
    await within(where).findByRole('option', { name: 'Garden' })
    const names = within(where)
      .getAllByRole('option')
      .map((option) => option.textContent)
    expect(names).toEqual([
      'Kitchen',
      'Cleaning',
      'Bathroom',
      'Laundry',
      'trash',
      'Pets',
      'Shopping',
      'Garden',
      'Other',
    ])
  })

  it('sends "Other" as no category', async () => {
    const { routes, fetchMock, user } = setUp()
    await openNewSheet(user)
    routes['POST /api/chores'] = { status: 201, body: { chore: { id: 30, name: 'Vacuum' } } }

    await user.type(await screen.findByLabelText('Name'), 'Vacuum')
    await user.type(screen.getByLabelText('Points'), '0')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Vacuum.')
    expect(sentBodies(fetchMock, 'POST', '/api/chores')[0].categoryId).toBeNull()
  })

  it('sends a chore with a list, where a name without points gets the points of the chore', async () => {
    const { routes, fetchMock, user } = setUp()
    await openNewSheet(user)
    routes['POST /api/chores'] = { status: 201, body: { chore: { id: 30, name: 'Vacuum' } } }

    await openNewList(user)
    await user.type(screen.getByLabelText('Name'), 'Gym')
    await user.type(screen.getByLabelText('Name 1'), 'Push')
    await user.type(screen.getByLabelText('Points 1'), '4')
    await user.type(screen.getByLabelText('Name 2'), 'Pull')
    // Pull gets the points of the chore, and the third row stays empty.
    await user.click(screen.getByRole('button', { name: 'Add a row' }))
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Vacuum.')
    const [body] = sentBodies(fetchMock, 'POST', '/api/chores')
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
    routes['POST /api/chores'] = { status: 201, body: { chore: { id: 31, name: 'Make dinner' } } }

    await openNewList(user, '2')
    await user.type(screen.getByLabelText('Name'), 'Make dinner')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    expect(await findMessage('alert', 'Put at least one name on the list.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/chores')).toHaveLength(0)

    await user.click(screen.getByLabelText('Everyone can add to the list, like a new dish'))
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Make dinner.')
    const [body] = sentBodies(fetchMock, 'POST', '/api/chores')
    expect(body).toMatchObject({ hasOptions: true, membersAddOptions: true, basePoints: 2 })
    expect(body.options).toEqual([])
  })

  it('says under the form that the list is empty when every row was removed', async () => {
    const { fetchMock, user } = setUp()
    await openNewSheet(user)
    await openNewList(user)
    await user.type(screen.getByLabelText('Name'), 'Gym')
    await user.click(screen.getByRole('button', { name: 'Remove row 2' }))
    await user.click(screen.getByRole('button', { name: 'Remove row 1' }))

    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    expect(await findMessage('alert', 'Put at least one name on the list.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/chores')).toHaveLength(0)
  })

  it('starts with the name, and shows the list to pick from only after a tap', async () => {
    const { user } = setUp()
    await openNewSheet(user)

    const sheet = await screen.findByRole('dialog', { name: 'Add a chore' })
    await within(sheet).findByLabelText('Name')
    const fields = [...sheet.querySelectorAll('input, select')].map((f) => f.labels[0].textContent)
    expect(fields).toEqual([
      'Name',
      'Where is it done?',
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
    expect(total).toHaveTextContent('Each log gives your points × 1.')

    // 3 points x 3 for high.
    await user.type(screen.getByLabelText('Points'), '3')
    await user.click(screen.getByLabelText('High ×3'))
    expect(total).toHaveTextContent('Each log gives 3 × 3 = 9 pts.')

    // A list with one at 5 points and one at the chore's 3.
    await user.click(screen.getByLabelText('Has a list to pick from'))
    expect(total).toHaveTextContent('Each log gives 3 × 3 = 9 pts.')
    await user.type(screen.getByLabelText('Name 1'), 'Push')
    await user.type(screen.getByLabelText('Points 1'), '5')
    await user.type(screen.getByLabelText('Name 2'), 'Pull')
    expect(total).toHaveTextContent('Each log gives 9–15 pts.')

    await user.click(screen.getByLabelText('Has a list to pick from'))
    await user.clear(screen.getByLabelText('Points'))
    await user.type(screen.getByLabelText('Points'), '0')
    expect(total).toHaveTextContent('A log is just counted, for no points.')
    await user.type(screen.getByLabelText('Points'), '.5')
    expect(total).toHaveTextContent('Each log gives your points × 3.')
  })

  it('stops a blank name before the API sees it', async () => {
    const { fetchMock, user } = setUp()
    await openNewSheet(user)

    await user.type(await screen.findByLabelText('Name'), '   ')
    await user.type(screen.getByLabelText('Points'), '2')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    expect(await screen.findByText('Give the chore a name.')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Give the chore a name.')

    expect(sentBodies(fetchMock, 'POST', '/api/chores')).toHaveLength(0)
  })

  it('takes at most 100 points, to keep the points fair', async () => {
    const { routes, fetchMock, user } = setUp()
    await openNewSheet(user)
    routes['POST /api/chores'] = { status: 201, body: { chore: { id: 30, name: 'Vacuum' } } }

    await user.type(await screen.findByLabelText('Name'), 'Vacuum')
    await user.type(screen.getByLabelText('Points'), '101')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    expect(screen.getByLabelText('Points')).toBeInvalid()
    expect(sentBodies(fetchMock, 'POST', '/api/chores')).toHaveLength(0)

    await user.clear(screen.getByLabelText('Points'))
    await user.type(screen.getByLabelText('Points'), '100')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    await findMessage('status', 'Added Vacuum.')
    expect(sentBodies(fetchMock, 'POST', '/api/chores')[0].basePoints).toBe(100)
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
    expect(sentBodies(fetchMock, 'POST', '/api/chores')).toHaveLength(0)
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
    expect(sentBodies(fetchMock, 'POST', '/api/chores')).toHaveLength(0)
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
    expect(secondName).toHaveFocus()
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

  it('asks for the points when the field is empty', async () => {
    const { user } = setUp()
    await openNewSheet(user)

    await user.type(await screen.findByLabelText('Name'), 'Vacuum')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    expect(await findMessage('alert', 'Type the points.')).toBeInTheDocument()
    expect(screen.getByLabelText('Points')).toHaveFocus()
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
    expect(sentBodies(fetchMock, 'POST', '/api/chores')).toHaveLength(0)
  })

  it('sends the same id when the answer got lost and the person tries again', async () => {
    const { routes, fetchMock, user } = setUp()
    await openNewSheet(user)
    routes['POST /api/chores'] = () => {
      throw new TypeError('Failed to fetch')
    }
    await user.type(await screen.findByLabelText('Name'), 'Vacuum')
    await user.type(screen.getByLabelText('Points'), '3')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    await findMessage('alert', "Can't reach ChoreLog")

    routes['POST /api/chores'] = { status: 201, body: { chore: { ...dishes, name: 'Vacuum' } } }
    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    await findMessage('status', 'Added Vacuum.')

    const [first, retry] = sentIds(fetchMock, '/api/chores')
    expect(first).toBeTruthy()
    expect(retry).toBe(first)
  })

  it('a slow save leaves the next sheet open, with its text', async () => {
    const { routes, user } = setUp()
    await openNewSheet(user)
    let answer
    routes['POST /api/chores'] = () => new Promise((resolve) => (answer = resolve))
    await user.type(await screen.findByLabelText('Name'), 'Vacuum')
    await user.type(screen.getByLabelText('Points'), '3')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: 'Throw away' }))

    await user.click(screen.getByRole('button', { name: 'Add a chore to Kitchen' }))
    await user.type(await screen.findByLabelText('Name'), 'Windows')
    answer({ status: 201, body: { chore: { ...dishes, id: 12, name: 'Vacuum' } } })

    expect(await findMessage('status', 'Added Vacuum.')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Windows')
  })
})

describe('editing a chore', () => {
  it('opens with the saved values and sends only what changed, in one PATCH', async () => {
    const { routes, fetchMock, user } = setUp()
    await openEditSheet(user, 'Dishes')
    routes['PATCH /api/chores/10'] = { body: { chore: dishes } }

    const name = await screen.findByLabelText('Name')
    expect(name).toHaveValue('Dishes')
    expect(screen.getByLabelText('Where is it done?')).toHaveValue('category 1')
    expect(screen.getByLabelText('Medium ×2')).toBeChecked()
    await user.clear(screen.getByLabelText('Points'))
    await user.type(screen.getByLabelText('Points'), '5')
    await user.selectOptions(screen.getByLabelText('Where is it done?'), 'Other')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await findMessage('status', 'Saved Dishes. It is under Other now.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/10')).toEqual([
      {
        categoryId: null,
        roomScope: 'none',
        roomKind: null,
        roomId: null,
        basePoints: 5,
      },
    ])
  })

  it('keeps the typed text when the list fails to load again', async () => {
    const { routes, user } = setUp()
    await openEditSheet(user, 'Gym')
    routes['PATCH /api/chores/11'] = { status: 404, body: { error: 'This chore is gone already.' } }
    const name = await screen.findByRole('textbox', { name: 'Name' })
    await user.type(name, ' at home')

    routes['GET /api/chores'] = { status: 503, body: { error: 'The database is down.' } }
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await findMessage('alert', 'This chore is gone already.')

    expect(name).toBeInTheDocument()
    expect(name).toHaveValue('Gym at home')
  })

  it('opens the names of the list over the form, and "Done" goes back to what was typed', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['PATCH /api/chores/11/options/5'] = { body: { option: {} } }
    await openEditSheet(user, 'Gym')
    await user.type(await screen.findByLabelText('Name'), ' at home')

    await user.click(screen.getByRole('button', { name: 'Change the names' }))
    // Nothing to log with in it.
    expect(screen.queryByText('Another day, amount or note')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Edit Push' }))
    const push = screen.getByRole('dialog', { name: 'Push' })
    await user.type(within(push).getByLabelText('Name'), ' day')
    await user.click(within(push).getByRole('button', { name: 'Save' }))
    await findMessage('status', 'Saved Push day.')
    await user.click(screen.getByRole('button', { name: 'Done' }))

    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(screen.getByLabelText('Name')).toHaveValue('Gym at home')
    expect(screen.getByRole('button', { name: 'Change the names' })).toHaveFocus()
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/11/options/5')).toEqual([
      { label: 'Push day' },
    ])
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/11')).toEqual([])
  })

  it('has no button for names on a chore without a list', async () => {
    const { user } = setUp()
    await openEditSheet(user, 'Dishes')

    await screen.findByLabelText('Name')
    expect(screen.queryByRole('button', { name: /^Change the/ })).not.toBeInTheDocument()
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
    expect(screen.getByText('Each log gives 2–9 pts.')).toBeInTheDocument()
    await user.clear(points)
    await user.type(points, '4')

    expect(screen.getByText('Each log gives 4–9 pts.')).toBeInTheDocument()
  })

  it('tells a save that failed after the person went to another page', async () => {
    const { routes, user } = setUp()
    await openEditSheet(user, 'Dishes')
    let answer
    routes['PATCH /api/chores/10'] = () => new Promise((resolve) => (answer = resolve))
    await user.type(await screen.findByLabelText('Name'), ' and pans')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: 'Throw away' }))
    await user.click(screen.getByRole('link', { name: 'History' }))
    await screen.findByRole('heading', { level: 1, name: 'History' })

    answer({ status: 503, body: { error: 'The database is down.' } })

    expect(
      await findMessage('alert', 'Could not save Dishes and pans. The database is down.'),
    ).toBeInTheDocument()
  })

  it('shows the error and loads again on "Try again"', async () => {
    const { routes, user } = setUp()
    routes['GET /api/chores'] = { status: 503, body: { error: 'The database is not available.' } }

    expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()
    routes['GET /api/chores'] = { body: { chores: [dishes] } }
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

    expect(await findMessage('alert', 'the other categories did not load')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Dishes')

    routes['GET /api/categories'] = { body: { categories: [kitchen] } }
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('option', { name: 'Kitchen' })).toBeInTheDocument()
  })

  it('shows the category of the chore also when the categories did not load', async () => {
    const laundry = { id: 4, name: 'Laundry' }
    const { routes, user } = setUp([{ ...dishes, category: laundry }, gym])
    routes['GET /api/rooms'] = { body: flatHome }
    routes['GET /api/categories'] = { status: 503, body: { error: 'Down.' } }
    await openEditSheet(user, 'Dishes')

    await findMessage('alert', 'the other categories did not load')
    const where = screen.getByLabelText('Where is it done?')
    expect(where).toHaveDisplayValue('Laundry')
    // A category that the home does not have yet cannot be made now.
    const choices = within(where).getAllByRole('option')
    expect(choices.map((option) => option.textContent)).toEqual([
      'Whole home',
      'Kitchen',
      'Bathroom',
      'Balcony',
      'Laundry',
      'Other',
    ])
  })

  it('says so when someone else archived the chore meanwhile', async () => {
    const { routes, user } = setUp()
    await openEditSheet(user, 'Dishes')
    routes['PATCH /api/chores/10'] = { status: 404, body: { error: 'This chore is gone already.' } }
    routes['GET /api/chores'] = { body: { chores: [gym] } }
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

  it('opens "Add a chore" with its place in the list', async () => {
    const { user } = setUp()

    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
    await user.click(await screen.findByRole('button', { name: 'Add a chore to Kitchen' }))

    const sheet = screen.getByRole('dialog', { name: 'Add a chore' })
    expect(within(sheet).getByLabelText('Where is it done?')).toHaveValue('category 1')
  })

  it('lets everyone add to the list of a chore, at points the admin sets', async () => {
    const { routes, fetchMock, user } = setUp()
    await openEditSheet(user, 'Gym')
    routes['PATCH /api/chores/11'] = { body: { chore: gym } }

    const everyone = await screen.findByLabelText('Everyone can add to the list, like a new dish')
    // Only the options have points until then.
    expect(screen.queryByRole('textbox', { description: /without a pick/ })).toBeNull()
    await user.click(everyone)
    const points = screen.getByRole('textbox', { description: /^For a log without a pick/ })
    await user.clear(points)
    await user.type(points, '2')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await findMessage('status', 'Saved Gym.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/11')).toEqual([
      { membersAddOptions: true, basePoints: 2 },
    ])
  })
})
