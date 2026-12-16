// The Manage page: who can open it, the chore list, categories and
// archived chores, through the whole app with a fake API.

import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { saveToken } from '../api'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

const admin = { ...alpInFlat, role: 'admin' }
const owner = { ...alpInFlat, role: 'owner' }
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

const oldChore = {
  id: 20,
  name: 'Wash the Car',
  basePoints: 10,
  priority: 'low',
  hasOptions: false,
  requiresComment: false,
  options: [],
}

function setUp({ user = admin, path = '/admin', tasks = [dishes], archived = [oldChore] } = {}) {
  saveToken('tok')
  const routes = {
    'GET /api/auth/me': { body: { user } },
    'GET /api/tasks': { body: { tasks } },
    'GET /api/tasks/archived': { body: { tasks: archived } },
    'GET /api/categories': { body: { categories: [kitchen] } },
  }
  const fetchMock = mockApi(routes)
  renderApp(path)
  return { routes, fetchMock, user: userEvent.setup() }
}

describe('who can manage', () => {
  it('sends a member who opens /admin to the tasks page', async () => {
    setUp({ user: alpInFlat })

    expect(await screen.findByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Manage' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Manage' })).not.toBeInTheDocument()
  })

  it('shows an admin the "Manage" link, which opens the page', async () => {
    const { user } = setUp({ path: '/' })

    await user.click(await screen.findByRole('link', { name: 'Manage' }))

    expect(await screen.findByRole('heading', { name: 'Manage' })).toBeInTheDocument()
  })

  it('links an admin to "add a chore" when there are no chores', async () => {
    const { user } = setUp({ path: '/', tasks: [] })

    await user.click(await screen.findByRole('link', { name: 'Add the first one' }))

    expect(await screen.findByRole('heading', { name: 'Add a chore' })).toBeInTheDocument()
  })
})

describe('the chore list', () => {
  it('lists the active chores by category with their points and an Edit link', async () => {
    const { user } = setUp()

    expect(await screen.findByRole('heading', { name: 'Kitchen', level: 3 })).toBeInTheDocument()
    expect(screen.getByText('4 pts')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Edit Dishes' }))

    expect(await screen.findByRole('heading', { name: 'Dishes', level: 1 })).toBeInTheDocument()
  })
})

describe('categories', () => {
  it('adds a category and loads the lists again', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/categories'] = { status: 201, body: { category: { id: 2, name: 'Garden' } } }

    await user.type(await screen.findByLabelText('New category'), '  Garden ')
    await user.click(screen.getByRole('button', { name: 'Add' }))

    expect(sentBodies(fetchMock, 'POST', '/api/categories')).toEqual([{ name: 'Garden' }])
    await screen.findByLabelText('New category')
    expect(screen.getByLabelText('New category')).toHaveValue('')
    expect(sentBodies(fetchMock, 'GET', '/api/categories')).toHaveLength(2)
  })

  it('shows the API text for a name that is taken, and keeps what was typed', async () => {
    const { routes, user } = setUp()
    routes['POST /api/categories'] = {
      status: 409,
      body: { error: 'A category with that name already exists.' },
    }

    await user.type(await screen.findByLabelText('New category'), 'kitchen')
    await user.click(screen.getByRole('button', { name: 'Add' }))

    expect(
      await findMessage('alert', 'A category with that name already exists.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('New category')).toHaveValue('kitchen')
  })

  it('renames a category', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['PATCH /api/categories/1'] = { body: { category: { id: 1, name: 'Kitchen stuff' } } }

    const field = await screen.findByLabelText('Name of category Kitchen')
    await user.type(field, ' stuff')
    await user.click(screen.getByRole('button', { name: 'Rename' }))

    expect(sentBodies(fetchMock, 'PATCH', '/api/categories/1')).toEqual([{ name: 'Kitchen stuff' }])
  })

  it('deletes a category only after a second tap that says where its chores go', async () => {
    const { routes, fetchMock, user } = setUp()
    let answerDelete
    routes['DELETE /api/categories/1'] = () =>
      new Promise((resolve) => {
        answerDelete = resolve
      })

    await user.click(await screen.findByRole('button', { name: 'Delete Kitchen' }))
    expect(screen.getByText(/Its chores move to Other/)).toHaveFocus()
    expect(sentBodies(fetchMock, 'DELETE', '/api/categories/1')).toHaveLength(0)
    const confirm = screen.getByRole('button', { name: 'Delete' })
    await user.click(confirm)
    // Busy while the request runs: a second tap sends nothing.
    expect(confirm).toHaveAttribute('aria-disabled', 'true')
    await user.click(confirm)
    answerDelete({ body: { message: 'Category deleted.' } })

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Categories' })).toHaveFocus())
    expect(sentBodies(fetchMock, 'DELETE', '/api/categories/1')).toHaveLength(1)
  })

  it('goes back to the Delete button when the delete is cancelled', async () => {
    const { user } = setUp()

    await user.click(await screen.findByRole('button', { name: 'Delete Kitchen' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.getByRole('button', { name: 'Delete Kitchen' })).toHaveFocus()
  })
})

describe('delete buttons', () => {
  it('shows "Delete category" and "Delete for good" in red, like the other deletes', async () => {
    setUp({ user: owner })

    expect(await screen.findByRole('button', { name: 'Delete Kitchen' })).toHaveClass(
      'button-danger',
    )
    expect(screen.getByRole('button', { name: 'Delete Wash the Car for good' })).toHaveClass(
      'button-danger',
    )
  })
})

describe('archived chores', () => {
  it('brings a chore back', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['PATCH /api/tasks/20/reactivate'] = { body: { task: oldChore } }

    await user.click(await screen.findByRole('button', { name: 'Bring back Wash the Car' }))

    expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/20/reactivate')).toHaveLength(1)
    expect(sentBodies(fetchMock, 'GET', '/api/tasks/archived')).toHaveLength(2)
  })

  it('does not offer "delete for good" to an admin', async () => {
    setUp()

    await screen.findByRole('button', { name: 'Bring back Wash the Car' })
    expect(
      screen.queryByRole('button', { name: 'Delete Wash the Car for good' }),
    ).not.toBeInTheDocument()
  })

  it('lets the owner delete for good only after typing the exact name', async () => {
    const { routes, fetchMock, user } = setUp({ user: owner })
    routes['DELETE /api/tasks/20'] = { body: { message: 'Task deleted.' } }

    await user.click(await screen.findByRole('button', { name: 'Delete Wash the Car for good' }))
    const field = screen.getByLabelText(/Type its name to confirm/)
    const deleteButton = screen.getByRole('button', { name: 'Delete for good' })
    expect(field).toHaveAttribute('autocapitalize', 'off')
    expect(field).toHaveFocus()

    await user.type(field, 'wash the car')
    expect(deleteButton).toBeDisabled()
    await user.clear(field)
    // A space at the end, as a phone keyboard may add, is fine.
    await user.type(field, 'Wash the Car ')
    expect(deleteButton).toBeEnabled()
    await user.click(deleteButton)

    expect(sentBodies(fetchMock, 'DELETE', '/api/tasks/20')).toEqual([
      { confirmName: 'Wash the Car' },
    ])
  })

  it('keeps "Delete for good" busy while the delete runs', async () => {
    const { routes, fetchMock, user } = setUp({ user: owner })
    let answerDelete
    routes['DELETE /api/tasks/20'] = () =>
      new Promise((resolve) => {
        answerDelete = resolve
      })

    await user.click(await screen.findByRole('button', { name: 'Delete Wash the Car for good' }))
    await user.type(screen.getByLabelText(/Type its name to confirm/), 'Wash the Car')
    await user.click(screen.getByRole('button', { name: 'Delete for good' }))

    const busyButton = screen.getByRole('button', { name: 'Deleting…' })
    expect(busyButton).toHaveAttribute('aria-disabled', 'true')
    await user.click(busyButton)
    answerDelete({ body: { message: 'Task deleted.' } })

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Archived chores' })).toHaveFocus(),
    )
    expect(sentBodies(fetchMock, 'DELETE', '/api/tasks/20')).toHaveLength(1)
  })

  it('shows the API error when the delete fails', async () => {
    const { routes, user } = setUp({ user: owner })
    routes['DELETE /api/tasks/20'] = {
      status: 400,
      body: { error: 'Archive the task before deleting it.' },
    }

    await user.click(await screen.findByRole('button', { name: 'Delete Wash the Car for good' }))
    await user.type(screen.getByLabelText(/Type its name to confirm/), 'Wash the Car')
    await user.click(screen.getByRole('button', { name: 'Delete for good' }))

    const section = screen.getByRole('heading', { name: 'Archived chores' }).parentElement
    const message = await findMessage('alert', 'Archive the task before deleting it.')
    expect(section).toContainElement(message)
  })
})
