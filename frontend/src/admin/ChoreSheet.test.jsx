// The sheet to add or edit a chore in edit mode on Chores, opened from the
// list and from the old Manage addresses, through the whole app with a fake
// API.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { saveToken } from '../api'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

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

function setUp(path, tasks = [dishes, gym]) {
  saveToken('tok')
  const routes = {
    'GET /api/auth/me': { body: { user: admin } },
    'GET /api/tasks': { body: { tasks } },
    'GET /api/tasks/archived': { body: { tasks: [] } },
    'GET /api/categories': { body: { categories: [kitchen] } },
  }
  const fetchMock = mockApi(routes)
  renderApp(path)
  return { routes, fetchMock, user: userEvent.setup() }
}

describe('adding a chore', () => {
  it('sends a fixed-points chore in one POST, then closes and says what it added', async () => {
    const { routes, fetchMock, user } = setUp('/admin/chores/new')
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
    const { routes, fetchMock, user } = setUp('/admin/chores/new')
    routes['POST /api/tasks'] = { status: 201, body: { task: { id: 30, name: 'Vacuum' } } }

    await user.type(await screen.findByLabelText('Name'), 'Vacuum')
    await user.type(screen.getByLabelText('Points'), '0')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Vacuum.')
    expect(sentBodies(fetchMock, 'POST', '/api/tasks')[0].categoryId).toBeNull()
  })

  it('sends a "pick one" chore with its options and no points of its own', async () => {
    const { routes, fetchMock, user } = setUp('/admin/chores/new')
    routes['POST /api/tasks'] = { status: 201, body: { task: { id: 30, name: 'Vacuum' } } }

    await user.click(await screen.findByLabelText('Pick one'))
    // Only the two option rows have points; the chore's own field is gone.
    expect(screen.getAllByLabelText('Points')).toHaveLength(2)
    await user.type(screen.getByLabelText('Name'), 'Gym')
    await user.type(screen.getByLabelText('Option 1'), 'Push')
    await user.type(screen.getAllByLabelText('Points')[0], '4')
    await user.type(screen.getByLabelText('Option 2'), 'Pull')
    await user.type(screen.getAllByLabelText('Points')[1], '6')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Vacuum.')
    const [body] = sentBodies(fetchMock, 'POST', '/api/tasks')
    expect(body.hasOptions).toBe(true)
    expect(body.basePoints).toBeUndefined()
    expect(body.options).toEqual([
      { label: 'Push', points: 4 },
      { label: 'Pull', points: 6 },
    ])
  })

  it('sends a chore where members add options with no options, but only then', async () => {
    const { routes, fetchMock, user } = setUp('/admin/chores/new')
    routes['POST /api/tasks'] = { status: 201, body: { task: { id: 31, name: 'Make dinner' } } }

    await user.click(await screen.findByLabelText('Pick one'))
    await user.type(screen.getByLabelText('Name'), 'Make dinner')
    await user.click(screen.getByRole('button', { name: 'Remove option 2' }))
    expect(screen.getByRole('button', { name: 'Remove option 1' })).toBeDisabled()
    await user.click(screen.getByLabelText('Members can add options, like a new dish'))
    await user.click(screen.getByRole('button', { name: 'Remove option 1' }))
    await user.type(screen.getByLabelText('Points for an option a member adds'), '2')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    await findMessage('status', 'Added Make dinner.')
    const [body] = sentBodies(fetchMock, 'POST', '/api/tasks')
    expect(body).toMatchObject({ hasOptions: true, membersAddOptions: true, basePoints: 2 })
    expect(body.options).toEqual([])
  })

  it('stops a blank name before the API sees it', async () => {
    const { fetchMock, user } = setUp('/admin/chores/new')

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
    const { routes, fetchMock, user } = setUp('/admin/chores/new')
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
    const { fetchMock, user } = setUp('/admin/chores/new')

    await user.click(await screen.findByLabelText('Pick one'))
    await user.type(screen.getByLabelText('Name'), 'Gym')
    await user.type(screen.getByLabelText('Option 1'), 'Push')
    await user.type(screen.getAllByLabelText('Points')[0], '101')
    await user.type(screen.getByLabelText('Option 2'), 'Pull')
    await user.type(screen.getAllByLabelText('Points')[1], '6')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    expect(screen.getAllByLabelText('Points')[0]).toBeInvalid()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks')).toHaveLength(0)
  })

  it('refuses two options with the same name, also in other case and with spaces', async () => {
    const { fetchMock, user } = setUp('/admin/chores/new')

    await user.click(await screen.findByLabelText('Pick one'))
    await user.type(screen.getByLabelText('Name'), 'Gym')
    await user.type(screen.getByLabelText('Option 1'), 'Push')
    await user.type(screen.getAllByLabelText('Points')[0], '4')
    await user.type(screen.getByLabelText('Option 2'), ' push ')
    await user.type(screen.getAllByLabelText('Points')[1], '6')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    expect(
      await findMessage('alert', 'Each option needs its own name. "push" is used twice.'),
    ).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks')).toHaveLength(0)
  })

  it('marks the option field that is wrong, for screen readers', async () => {
    const { user } = setUp('/admin/chores/new')

    await user.click(await screen.findByLabelText('Pick one'))
    await user.type(screen.getByLabelText('Name'), 'Gym')
    await user.type(screen.getByLabelText('Option 1'), 'Push')
    await user.type(screen.getAllByLabelText('Points')[0], '4')
    await user.type(screen.getByLabelText('Option 2'), 'Push')
    await user.type(screen.getAllByLabelText('Points')[1], '6')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    const message = await findMessage(
      'alert',
      'Each option needs its own name. "Push" is used twice.',
    )
    const secondName = screen.getByLabelText('Option 2')
    expect(secondName).toHaveAttribute('aria-invalid', 'true')
    expect(secondName).toHaveAttribute('aria-describedby', message.id)
    expect(screen.getByLabelText('Option 1')).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('drops the option error when an option is removed', async () => {
    const { user } = setUp('/admin/chores/new')

    await user.click(await screen.findByLabelText('Pick one'))
    await user.type(screen.getByLabelText('Name'), 'Gym')
    await user.type(screen.getByLabelText('Option 1'), 'Push')
    await user.type(screen.getAllByLabelText('Points')[0], '4')
    await user.type(screen.getByLabelText('Option 2'), 'Push')
    await user.type(screen.getAllByLabelText('Points')[1], '6')
    await user.click(screen.getByRole('button', { name: 'Add an option' }))
    await user.type(screen.getByLabelText('Option 3'), 'Legs')
    await user.type(screen.getAllByLabelText('Points')[2], '5')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))
    await findMessage('alert', 'Each option needs its own name. "Push" is used twice.')

    await user.click(screen.getByRole('button', { name: 'Remove option 1' }))

    expect(screen.getByLabelText('Option 2')).toHaveValue('Legs')
    expect(screen.getByLabelText('Option 2')).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('lets the browser refuse points that are not whole', async () => {
    const { fetchMock, user } = setUp('/admin/chores/new')

    await user.type(await screen.findByLabelText('Name'), 'Vacuum')
    await user.type(screen.getByLabelText('Points'), '1.5')
    await user.click(screen.getByRole('button', { name: 'Add chore' }))

    expect(screen.getByLabelText('Points')).toBeInvalid()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks')).toHaveLength(0)
  })
})

describe('editing a chore', () => {
  it('opens with the saved values and saves them in one PATCH', async () => {
    const { routes, fetchMock, user } = setUp('/admin/chores/10')
    routes['PATCH /api/tasks/10'] = { body: { task: dishes } }

    const name = await screen.findByLabelText('Name')
    expect(name).toHaveValue('Dishes')
    expect(screen.getByLabelText('Category')).toHaveValue('1')
    expect(screen.getByLabelText('Medium ×2')).toBeChecked()
    await user.clear(screen.getByLabelText('Points'))
    await user.type(screen.getByLabelText('Points'), '5')
    await user.selectOptions(screen.getByLabelText('Category'), 'No category')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await findMessage('status', 'Saved.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/10')).toEqual([
      {
        name: 'Dishes',
        categoryId: null,
        priority: 'medium',
        requiresComment: false,
        basePoints: 5,
      },
    ])
  })

  it('shows the error and loads again on "Try again"', async () => {
    const { routes, user } = setUp('/admin/chores/10')
    routes['GET /api/tasks'] = { status: 503, body: { error: 'The database is not available.' } }

    expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()
    routes['GET /api/tasks'] = { body: { tasks: [dishes] } }
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    const sheet = await screen.findByRole('dialog', { name: 'Dishes' })
    expect(within(sheet).getByLabelText('Name')).toHaveValue('Dishes')
  })

  it('says so when the categories did not load, and keeps the chore editable', async () => {
    const { routes, user } = setUp('/admin/chores/10')
    routes['GET /api/categories'] = {
      status: 503,
      body: { error: 'The database is not available.' },
    }

    expect(
      await findMessage('alert', "The categories did not load, so the category can't be picked"),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Dishes')

    routes['GET /api/categories'] = { body: { categories: [kitchen] } }
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('option', { name: 'Kitchen' })).toBeInTheDocument()
  })

  it('says so when the chore is not in the active list', async () => {
    setUp('/admin/chores/99')

    const sheet = await screen.findByRole('dialog', { name: 'Edit chore' })
    expect(within(sheet).getByText('Not here. It may be archived.')).toBeInTheDocument()
  })

  it('opens from the pencil on the list, and gives the focus back to it on close', async () => {
    const { user } = setUp('/')

    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
    const pencil = screen.getByRole('button', { name: 'Edit Dishes' })
    await user.click(pencil)
    const sheet = screen.getByRole('dialog', { name: 'Dishes' })
    await user.click(within(sheet).getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(pencil).toHaveFocus()
  })

  it('opens "Add a chore" with the category of its place in the list', async () => {
    const { user } = setUp('/')

    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
    await user.click(await screen.findByRole('button', { name: 'Add a chore to Kitchen' }))

    const sheet = screen.getByRole('dialog', { name: 'Add a chore' })
    expect(within(sheet).getByLabelText('Category')).toHaveValue('1')
  })

  it('lets members add options to a chore with options, at points the admin sets', async () => {
    const { routes, fetchMock, user } = setUp('/admin/chores/11')
    routes['PATCH /api/tasks/11'] = { body: { task: gym } }

    await user.click(await screen.findByLabelText('Members can add options, like a new dish'))
    const points = screen.getByLabelText('Points for an option a member adds')
    await user.clear(points)
    await user.type(points, '2')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await findMessage('status', 'Saved.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/11')).toEqual([
      {
        name: 'Gym',
        categoryId: null,
        priority: 'low',
        requiresComment: false,
        membersAddOptions: true,
        basePoints: 2,
      },
    ])
  })
})

describe('editing options', () => {
  it('adds an option at once and loads the chore again', async () => {
    const { routes, fetchMock, user } = setUp('/admin/chores/11')
    routes['POST /api/tasks/11/options'] = {
      status: 201,
      body: { option: { id: 8, label: 'Cardio', points: 3, isActive: true } },
    }

    await user.type(await screen.findByLabelText('New option'), ' Cardio ')
    await user.type(screen.getByLabelText('New points'), '3')
    await user.click(screen.getByRole('button', { name: 'Add option' }))

    expect(await findMessage('status', 'Saved.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/options')).toEqual([
      { label: 'Cardio', points: 3 },
    ])
    expect(sentBodies(fetchMock, 'GET', '/api/tasks')).toHaveLength(2)
  })

  it('saves a changed option', async () => {
    const { routes, fetchMock, user } = setUp('/admin/chores/11')
    routes['PATCH /api/tasks/11/options/5'] = { body: { option: {} } }

    const points = await screen.findByLabelText('Points of Push')
    await user.clear(points)
    await user.type(points, '5')
    await user.click(screen.getByRole('button', { name: 'Save Push' }))

    expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/11/options/5')).toEqual([
      { label: 'Push', points: 5 },
    ])
  })

  it('refuses a new name that another option has, also an archived one', async () => {
    const { fetchMock, user } = setUp('/admin/chores/11')

    await user.type(await screen.findByLabelText('New option'), ' pull ')
    await user.type(screen.getByLabelText('New points'), '3')
    await user.click(screen.getByRole('button', { name: 'Add option' }))
    expect(
      await findMessage('alert', 'Each option needs its own name. "pull" is used twice.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('New option')).toHaveAttribute('aria-invalid', 'true')

    await user.clear(screen.getByLabelText('New option'))
    await user.type(screen.getByLabelText('New option'), 'LEGS')
    await user.click(screen.getByRole('button', { name: 'Add option' }))
    expect(
      await findMessage(
        'alert',
        '"Legs" is an archived option of this chore. Bring it back instead.',
      ),
    ).toBeInTheDocument()

    const name = screen.getByLabelText('Name of Push')
    await user.clear(name)
    await user.type(name, 'Pull')
    await user.click(screen.getByRole('button', { name: 'Save Push' }))
    expect(
      await findMessage('alert', 'Each option needs its own name. "Pull" is used twice.'),
    ).toBeInTheDocument()

    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/options')).toHaveLength(0)
    expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/11/options/5')).toHaveLength(0)
  })

  it('lets an option keep its own name in other case', async () => {
    const { routes, fetchMock, user } = setUp('/admin/chores/11')
    routes['PATCH /api/tasks/11/options/5'] = { body: { option: {} } }

    const name = await screen.findByLabelText('Name of Push')
    await user.clear(name)
    await user.type(name, 'PUSH')
    await user.click(screen.getByRole('button', { name: 'Save Push' }))

    await waitFor(() =>
      expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/11/options/5')).toEqual([
        { label: 'PUSH', points: 4 },
      ]),
    )
  })

  it('takes at most 100 points for an option when editing', async () => {
    const { fetchMock, user } = setUp('/admin/chores/11')

    const points = await screen.findByLabelText('Points of Push')
    await user.clear(points)
    await user.type(points, '101')
    await user.click(screen.getByRole('button', { name: 'Save Push' }))
    await user.type(screen.getByLabelText('New option'), 'Core')
    await user.type(screen.getByLabelText('New points'), '101')
    await user.click(screen.getByRole('button', { name: 'Add option' }))

    expect(points).toBeInvalid()
    expect(screen.getByLabelText('New points')).toBeInvalid()
    expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/11/options/5')).toHaveLength(0)
    expect(sentBodies(fetchMock, 'POST', '/api/tasks/11/options')).toHaveLength(0)
  })

  it('removes an option only after a second tap, and shows what the API did', async () => {
    const { routes, fetchMock, user } = setUp('/admin/chores/11')
    routes['DELETE /api/tasks/11/options/6'] = {
      body: { message: 'Option archived. Its past logs keep their points.' },
    }

    const removeButton = await screen.findByRole('button', { name: 'Remove Pull' })
    expect(removeButton).toHaveClass('button-danger')
    await user.click(removeButton)
    expect(screen.getByText(/Its past logs keep their points\.$/)).toHaveFocus()
    expect(sentBodies(fetchMock, 'DELETE', '/api/tasks/11/options/6')).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(await findMessage('status', 'Option archived.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Options' })).toHaveFocus()
    expect(sentBodies(fetchMock, 'DELETE', '/api/tasks/11/options/6')).toHaveLength(1)
  })

  it('goes back to the Remove button when the remove is cancelled', async () => {
    const { fetchMock, user } = setUp('/admin/chores/11')

    await user.click(await screen.findByRole('button', { name: 'Remove Pull' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.getByRole('button', { name: 'Remove Pull' })).toHaveFocus()
    expect(sentBodies(fetchMock, 'DELETE', '/api/tasks/11/options/6')).toHaveLength(0)
  })

  it('does not let the last active option be removed', async () => {
    const lastOne = {
      ...gym,
      options: [
        { id: 5, label: 'Push', points: 4, isActive: true },
        { id: 7, label: 'Legs', points: 9, isActive: false },
      ],
    }
    setUp('/admin/chores/11', [lastOne])

    expect(await screen.findByRole('button', { name: 'Remove Push' })).toBeDisabled()
  })

  it('lets the last option go on a chore where members add options', async () => {
    const meal = {
      ...gym,
      membersAddOptions: true,
      options: [{ id: 5, label: 'Tacos', points: 2, isActive: true }],
    }
    setUp('/admin/chores/11', [meal])

    expect(await screen.findByRole('button', { name: 'Remove Tacos' })).toBeEnabled()
  })

  it('brings an archived option back', async () => {
    const { routes, fetchMock, user } = setUp('/admin/chores/11')
    routes['PATCH /api/tasks/11/options/7'] = { body: { option: {} } }

    await user.click(await screen.findByRole('button', { name: 'Bring back Legs' }))

    expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/11/options/7')).toEqual([{ isActive: true }])
  })
})
