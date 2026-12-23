// Edit mode on Chores: who sees it, the edit rows, categories, "Show"
// and the archived chores, through the whole app with a fake API.

import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { saveToken } from '../api/request'
import App from '../App'
import { AuthProvider } from '../auth/AuthProvider'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

const admin = { ...alpInFlat, role: 'admin' }
const owner = { ...alpInFlat, role: 'owner' }
const kitchen = { id: 1, name: 'Kitchen' }
const garden = { id: 2, name: 'Garden' }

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
  lastLoggedAt: '2026-12-01T10:00:00.000Z',
}

const walk = {
  ...dishes,
  id: 11,
  name: 'Walk',
  basePoints: 0,
  category: null,
  lastLoggedAt: null,
}

const vacuum = {
  ...dishes,
  id: 12,
  name: 'Vacuum',
  basePoints: 3,
  category: null,
  lastLoggedAt: '2026-12-10T10:00:00.000Z',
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

function setUp({ user = admin, path = '/', tasks = [dishes], archived = [oldChore] } = {}) {
  saveToken('tok')
  const routes = {
    'GET /api/auth/me': { body: { user } },
    'GET /api/tasks': { body: { tasks } },
    'GET /api/tasks/archived': { body: { tasks: archived } },
    'GET /api/categories': { body: { categories: [garden, kitchen] } },
  }
  const fetchMock = mockApi(routes)
  renderApp(path)
  return { routes, fetchMock, user: userEvent.setup() }
}

async function startEditing(user) {
  await user.click(await screen.findByRole('button', { name: 'Edit list' }))
}

// "Show": the phone's own list. In edit mode its name says that.
const showList = () => screen.findByRole('combobox', { name: /^Show chores( to edit)?$/ })

// The search is behind its icon: a tap opens the field.
async function openSearch(user) {
  await user.click(await screen.findByRole('button', { name: 'Search chores' }))
  return screen.getByRole('searchbox', { name: 'Search chores' })
}

describe('who can edit the list', () => {
  it('gives a member no "Edit list" switch, no Manage tab and no archived list', async () => {
    const { fetchMock } = setUp({ user: alpInFlat })

    expect(await screen.findByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit list' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Manage' })).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'GET', '/api/tasks/archived')).toHaveLength(0)
  })

  it('sends a member who opens the address of the edit list to the chores', async () => {
    setUp({ user: alpInFlat, path: '/admin' })

    expect(await screen.findByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Dishes' })).not.toBeInTheDocument()
  })

  it('has one tools row: "Show", the search icon and the pencil, in that order', async () => {
    const shower = { ...dishes, id: 13, name: 'Clean the shower', category: null }
    setUp({ tasks: [dishes, shower] })

    const show = await showList()
    const pencil = screen.getByRole('button', { name: 'Edit list' })
    const row = within(pencil.parentElement.parentElement)
    expect(row.getByRole('combobox')).toBe(show)
    expect(row.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      'Search chores',
      'Edit list',
    ])
    // The pencil says its word as a tooltip, like every round icon button.
    expect(row.getByRole('button', { name: 'Edit list' })).toHaveAttribute('title', 'Edit list')
    // No word on it, only the icon.
    expect(row.getByRole('button', { name: 'Edit list' }).textContent).toBe('')
  })

  it('keeps the search and the crossed-out pencil in one row at the top of the screen in edit mode', async () => {
    const { user } = setUp()
    await startEditing(user)

    const search = await openSearch(user)
    const done = screen.getByRole('button', { name: 'Stop editing' })
    const row = done.closest('.sticky')
    expect(row).toContainElement(search)
  })

  it('turns edit mode on with "Edit list", and off with the crossed-out pencil in its place', async () => {
    const { user } = setUp()

    const toggle = await screen.findByRole('button', { name: 'Edit list' })
    await user.click(toggle)

    expect(toggle).toHaveAccessibleName('Stop editing')
    expect(await findMessage('status', 'Edit mode is on.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log Dishes' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit Dishes' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Archive Dishes' })).toBeInTheDocument()

    await user.click(toggle)
    expect(toggle).toHaveAccessibleName('Edit list')
    expect(screen.getByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
  })

  it('opens edit mode from its address', async () => {
    setUp({ path: '/admin' })

    expect(await screen.findByRole('button', { name: 'Edit Dishes' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Stop editing' })).toBeInTheDocument()
  })
})

describe('a reload after the address of the edit list', () => {
  // The browser keeps the state of the address over a reload, and after Back.
  function openApp() {
    return render(
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>,
    )
  }

  it('opens edit mode only once', async () => {
    saveToken('tok')
    mockApi({
      'GET /api/auth/me': { body: { user: admin } },
      'GET /api/tasks': { body: { tasks: [dishes] } },
      'GET /api/categories': { body: { categories: [kitchen] } },
    })
    window.history.replaceState(null, '', '/admin')
    const { unmount } = openApp()
    expect(await screen.findByRole('button', { name: 'Edit Dishes' })).toBeInTheDocument()

    unmount()
    openApp()

    expect(await screen.findByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
  })
})

describe('the list in edit mode', () => {
  it('shows every category, also an empty one, each with "Add a chore"', async () => {
    const { user } = setUp({ tasks: [dishes, walk] })
    await startEditing(user)

    const headings = await screen.findAllByRole('heading', { level: 2 })
    expect(headings.map((heading) => heading.textContent)).toEqual(['Garden', 'Kitchen', 'Other'])
    expect(screen.getByRole('button', { name: 'Add a chore to Garden' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add a chore to Kitchen' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add a chore' })).toBeInTheDocument()
  })

  it('keeps the picture next to the category name', async () => {
    const { user } = setUp()
    const kitchen = await screen.findByRole('heading', { name: 'Kitchen' })
    const picture = kitchen.querySelector('img').src
    expect(picture).toMatch(/categories\/kitchen/)

    await startEditing(user)
    const kitchenInEditMode = await screen.findByRole('heading', { name: 'Kitchen' })
    expect(kitchenInEditMode.querySelector('img')).toHaveAttribute('src', new URL(picture).pathname)
  })

  it('archives a chore at once and says where it went', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['PATCH /api/tasks/10/archive'] = { body: { task: dishes } }
    await startEditing(user)

    await user.click(await screen.findByRole('button', { name: 'Archive Dishes' }))

    expect(
      await findMessage('status', 'Archived Dishes. It is under Archived.'),
    ).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/10/archive')).toHaveLength(1)
    expect(sentBodies(fetchMock, 'GET', '/api/tasks')).toHaveLength(2)
    // The row and its button go away: the focus moves to the crossed-out pencil.
    expect(screen.getByRole('button', { name: 'Stop editing' })).toHaveFocus()
  })

  it('says nothing is wrong when a slow archive works after the person left the page', async () => {
    const { routes, fetchMock, user } = setUp()
    let answer
    routes['PATCH /api/tasks/10/archive'] = () => new Promise((resolve) => (answer = resolve))
    await startEditing(user)
    await user.click(await screen.findByRole('button', { name: 'Archive Dishes' }))
    await user.click(screen.getByRole('link', { name: 'People' }))
    await screen.findByRole('heading', { level: 1, name: 'People' })

    await act(async () => answer({ body: { task: dishes } }))

    expect(
      await findMessage('status', 'Archived Dishes. It is under Archived.'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Could not archive/)).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/10/archive')).toHaveLength(1)
  })

  it('shows the error of a failed archive in the row of the chore', async () => {
    const { routes, user } = setUp({ tasks: [dishes, walk] })
    routes['PATCH /api/tasks/11/archive'] = {
      status: 503,
      body: { error: 'The database is down.' },
    }
    await startEditing(user)

    const archive = await screen.findByRole('button', { name: 'Archive Walk' })
    await user.click(archive)

    const error = await findMessage('alert', 'The database is down.')
    expect(error.closest('li')).toContainElement(archive)
  })

  it('says it when the chore is gone already, and loads the list again', async () => {
    const { routes, user } = setUp({ tasks: [dishes, walk] })
    routes['PATCH /api/tasks/11/archive'] = () => {
      routes['GET /api/tasks'] = { body: { tasks: [dishes] } }
      return { status: 404, body: { error: 'This chore is gone already.' } }
    }
    await startEditing(user)

    const archive = await screen.findByRole('button', { name: 'Archive Walk' })
    await user.click(archive)

    expect(await findMessage('status', 'This chore is gone already.')).toBeInTheDocument()
    await waitFor(() => expect(archive).not.toBeInTheDocument())
  })

  it('searches chores in edit mode too', async () => {
    const { user } = setUp({ tasks: [dishes, walk] })
    await startEditing(user)

    await user.type(await openSearch(user), 'wal')

    expect(screen.getByRole('button', { name: 'Edit Walk' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Dishes' })).not.toBeInTheDocument()
    // While a search shows, empty categories and the add buttons step aside.
    expect(screen.queryByRole('heading', { name: 'Garden' })).not.toBeInTheDocument()
  })

  it('offers to add a chore that a search does not find, only when "Show" is "All"', async () => {
    const { user } = setUp()
    await startEditing(user)

    await user.type(await openSearch(user), 'litter')
    await user.click(screen.getByRole('button', { name: 'Add "litter"' }))
    expect(await screen.findByLabelText('Name')).toHaveValue('litter')
    await user.click(screen.getByRole('button', { name: 'Close' }))

    await user.selectOptions(await showList(), 'No points')
    expect(screen.getByText('No chores match.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add "litter"' })).not.toBeInTheDocument()
  })
})

describe('"Show" in edit mode', () => {
  it('is in the same place with its own choices, also when there are no chores', async () => {
    const { user } = setUp({ tasks: [] })
    await startEditing(user)

    const show = await showList()
    expect(show).toHaveAccessibleName('Show chores to edit')
    const options = within(show).getAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual([
      'All',
      'Archived',
      'No points',
      'Not done in a while',
    ])
  })

  it('leaves the pick of the list to log from alone, and starts at "All" each time', async () => {
    const { user } = setUp({ tasks: [dishes, walk] })
    await user.selectOptions(await showList(), 'Kitchen')

    await startEditing(user)
    expect(await showList()).toHaveDisplayValue('All')
    await user.selectOptions(await showList(), 'No points')
    await user.click(screen.getByRole('button', { name: 'Stop editing' }))
    expect(await showList()).toHaveDisplayValue('Kitchen')

    await startEditing(user)
    expect(await showList()).toHaveDisplayValue('All')
  })

  it('"No points" shows only the chores that are just counted', async () => {
    const { user } = setUp({ tasks: [dishes, walk] })
    await startEditing(user)

    await user.selectOptions(await showList(), 'No points')

    expect(screen.getByRole('button', { name: 'Edit Walk' })).toBeInTheDocument()
    expect(screen.getByText('Just counted')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Dishes' })).not.toBeInTheDocument()
  })

  it('"Not done in a while" puts the oldest last log first, and never logged at the end', async () => {
    const { user } = setUp({ tasks: [dishes, vacuum, walk] })
    await startEditing(user)

    await user.selectOptions(await showList(), 'Not done in a while')

    const editButtons = screen.getAllByRole('button', { name: /^Edit (?!list)/ })
    expect(editButtons.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Edit Dishes',
      'Edit Vacuum',
      'Edit Walk',
    ])
    const heading = screen.getByRole('heading', { name: 'Never logged' })
    const isBeforeWalk = heading.compareDocumentPosition(editButtons[2])
    expect(isBeforeWalk).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(heading.compareDocumentPosition(editButtons[1])).toBe(Node.DOCUMENT_POSITION_PRECEDING)
  })
})

describe('categories', () => {
  it('adds a category and loads the lists again', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/categories'] = { status: 201, body: { category: { id: 3, name: 'Pets' } } }
    await startEditing(user)

    await user.type(await screen.findByLabelText('New category'), '  Pets ')
    await user.click(screen.getByRole('button', { name: 'Add' }))

    expect(sentBodies(fetchMock, 'POST', '/api/categories')).toEqual([
      { name: 'Pets', picture: null },
    ])
    expect(await findMessage('status', 'Added the category Pets.')).toBeInTheDocument()
    expect(screen.getByLabelText('New category')).toHaveValue('')
    expect(sentBodies(fetchMock, 'GET', '/api/categories')).toHaveLength(2)
  })

  it('goes to the new category, which stands in the order of the names', async () => {
    const { routes, user } = setUp()
    const garage = { id: 3, name: 'Garage' }
    routes['POST /api/categories'] = () => {
      const [first, ...rest] = routes['GET /api/categories'].body.categories
      routes['GET /api/categories'] = { body: { categories: [first, garage, ...rest] } }
      return { status: 201, body: { category: garage } }
    }
    await startEditing(user)

    await user.type(await screen.findByLabelText('New category'), 'Garage')
    await user.click(screen.getByRole('button', { name: 'Add' }))

    expect(await screen.findByRole('heading', { name: 'Garage' })).toHaveFocus()

    // Only once: a search that hides it and shows it again keeps the focus.
    await user.click(screen.getByRole('button', { name: 'Search chores' }))
    const search = screen.getByRole('searchbox', { name: 'Search chores' })
    await user.type(search, 'v')
    expect(screen.queryByRole('heading', { name: 'Garage' })).not.toBeInTheDocument()
    await user.clear(search)
    expect(screen.getByRole('heading', { name: 'Garage' })).toBeInTheDocument()
    expect(search).toHaveFocus()
  })

  it('shows the API text for a name that is taken, and keeps what was typed', async () => {
    const { routes, user } = setUp()
    routes['POST /api/categories'] = {
      status: 409,
      body: { error: 'A category with that name already exists.' },
    }
    await startEditing(user)

    await user.type(await screen.findByLabelText('New category'), 'kitchen')
    await user.click(screen.getByRole('button', { name: 'Add' }))

    expect(
      await findMessage('alert', 'A category with that name already exists.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('New category')).toHaveValue('kitchen')
  })

  it('shows a new category when only its answer got lost', async () => {
    const { routes, user } = setUp()
    routes['POST /api/categories'] = () => {
      const { categories } = routes['GET /api/categories'].body
      routes['GET /api/categories'] = {
        body: { categories: [...categories, { id: 3, name: 'Pets' }] },
      }
      throw new TypeError('Failed to fetch')
    }
    await startEditing(user)

    await user.type(await screen.findByLabelText('New category'), 'Pets')
    await user.click(screen.getByRole('button', { name: 'Add' }))

    expect(await findMessage('alert', "Can't reach ChoreLog.")).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Pets' })).toBeInTheDocument()
  })

  it('renames a category from its heading', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['PATCH /api/categories/1'] = { body: { category: { id: 1, name: 'Kitchen stuff' } } }
    await startEditing(user)

    await user.click(await screen.findByRole('button', { name: 'Edit Kitchen' }))
    const field = screen.getByLabelText('New name for Kitchen')
    expect(field).toHaveFocus()
    await user.type(field, ' stuff')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(sentBodies(fetchMock, 'PATCH', '/api/categories/1')).toEqual([{ name: 'Kitchen stuff' }])
    expect(await findMessage('status', 'Renamed Kitchen to Kitchen stuff.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Kitchen' })).toHaveFocus()
  })

  it('goes back to the pencil when an edit is cancelled', async () => {
    const { user } = setUp()
    await startEditing(user)

    await user.click(await screen.findByRole('button', { name: 'Edit Kitchen' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.getByRole('button', { name: 'Edit Kitchen' })).toHaveFocus()
  })

  describe('its picture', () => {
    function pictureIn(element) {
      return element.querySelector('img')?.getAttribute('src') ?? null
    }

    async function openPictures(user, buttonName) {
      await user.click(screen.getByRole('button', { name: buttonName }))
      return within(screen.getByRole('dialog', { name: 'Pick a picture' }))
    }

    it('is picked from the whole library, saved alone, and shown by the name', async () => {
      const { routes, fetchMock, user } = setUp()
      const picked = { ...kitchen, picture: 'pantry' }
      routes['PATCH /api/categories/1'] = () => {
        routes['GET /api/tasks'].body.tasks = [{ ...dishes, category: picked }]
        routes['GET /api/categories'].body.categories = [garden, picked]
        return { body: { category: picked } }
      }
      await startEditing(user)
      await user.click(await screen.findByRole('button', { name: 'Edit Kitchen' }))

      const sheet = await openPictures(user, 'Picture: Kitchen')
      expect(sheet.getAllByRole('radio')).toHaveLength(53)
      expect(sheet.getByRole('radio', { name: 'By the name' })).toBeChecked()
      await user.click(sheet.getByRole('radio', { name: 'Pantry' }))

      // One tap picks and closes. Nothing is saved before "Save".
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      const button = screen.getByRole('button', { name: 'Picture: Pantry' })
      expect(button).toHaveFocus()
      expect(pictureIn(button)).toMatch(/pantry/)
      expect(sentBodies(fetchMock, 'PATCH', '/api/categories/1')).toEqual([])

      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(await findMessage('status', 'Saved Kitchen.')).toBeInTheDocument()
      expect(sentBodies(fetchMock, 'PATCH', '/api/categories/1')).toEqual([{ picture: 'pantry' }])
      const heading = screen.getByRole('heading', { name: 'Kitchen' })
      await waitFor(() => expect(pictureIn(heading)).toMatch(/pantry/))
      // Out of edit mode too.
      await user.click(screen.getByRole('button', { name: 'Stop editing' }))
      expect(pictureIn(screen.getByRole('heading', { name: 'Kitchen' }))).toMatch(/pantry/)
    })

    it('goes back to the one by the name', async () => {
      const picked = { ...kitchen, picture: 'dog' }
      const { routes, fetchMock, user } = setUp({ tasks: [{ ...dishes, category: picked }] })
      routes['GET /api/categories'].body.categories = [picked]
      routes['PATCH /api/categories/1'] = { body: { category: kitchen } }
      await startEditing(user)
      await user.click(await screen.findByRole('button', { name: 'Edit Kitchen' }))

      const sheet = await openPictures(user, 'Picture: Dog')
      expect(sheet.getByRole('radio', { name: 'Dog' })).toBeChecked()
      await user.click(sheet.getByRole('radio', { name: 'By the name' }))
      expect(screen.getByRole('button', { name: 'Picture: Kitchen' })).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(sentBodies(fetchMock, 'PATCH', '/api/categories/1')).toEqual([{ picture: null }])
    })

    it('follows what is typed for a new category, until one is picked', async () => {
      const { routes, fetchMock, user } = setUp()
      routes['POST /api/categories'] = { status: 201, body: { category: { id: 3, name: 'Rex' } } }
      await startEditing(user)
      const field = await screen.findByLabelText('New category')
      // No picture fits an empty name.
      expect(screen.getByRole('button', { name: 'Pick a picture' })).toBeInTheDocument()

      await user.type(field, 'Dog walks')
      expect(screen.getByRole('button', { name: 'Picture: Dog' })).toBeInTheDocument()

      const sheet = await openPictures(user, 'Picture: Dog')
      await user.click(sheet.getByRole('radio', { name: 'Outdoors' }))
      await user.clear(field)
      await user.type(field, 'Rex')
      expect(screen.getByRole('button', { name: 'Picture: Outdoors' })).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Add' }))

      expect(sentBodies(fetchMock, 'POST', '/api/categories')).toEqual([
        { name: 'Rex', picture: 'outdoors' },
      ])
      // The next category starts without it.
      expect(await screen.findByRole('button', { name: 'Pick a picture' })).toBeInTheDocument()
    })

    it('is picked with the keyboard: the arrows look around, Enter closes and saves nothing', async () => {
      const { fetchMock, user } = setUp()
      await startEditing(user)
      await user.click(await screen.findByRole('button', { name: 'Edit Kitchen' }))
      const sheet = await openPictures(user, 'Picture: Kitchen')

      sheet.getByRole('radio', { name: 'By the name' }).focus()
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(sheet.getByRole('radio', { name: 'Anything' })).toBeChecked()
      await user.keyboard('{Enter}')

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Picture: Anything' })).toHaveFocus()
      expect(sentBodies(fetchMock, 'PATCH', '/api/categories/1')).toEqual([])
    })
  })

  it('deletes a category only after a second tap that says where its chores go', async () => {
    const { routes, fetchMock, user } = setUp()
    let answerDelete
    routes['DELETE /api/categories/1'] = () =>
      new Promise((resolve) => {
        answerDelete = resolve
      })
    await startEditing(user)

    await user.click(await screen.findByRole('button', { name: 'Delete Kitchen' }))
    expect(screen.getByText(/Its chores move to Other/)).toHaveFocus()
    expect(sentBodies(fetchMock, 'DELETE', '/api/categories/1')).toHaveLength(0)
    const confirm = screen.getByRole('button', { name: 'Delete' })
    await user.click(confirm)
    // Busy while the request runs: a second tap sends nothing.
    expect(confirm).toHaveAttribute('aria-disabled', 'true')
    await user.click(confirm)
    answerDelete({ body: { message: 'Category deleted.' } })

    await waitFor(() => expect(screen.getByRole('button', { name: 'Stop editing' })).toHaveFocus())
    expect(sentBodies(fetchMock, 'DELETE', '/api/categories/1')).toHaveLength(1)
  })

  it('goes back to the trash can when the delete is cancelled', async () => {
    const { user } = setUp()
    await startEditing(user)

    await user.click(await screen.findByRole('button', { name: 'Delete Kitchen' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.getByRole('button', { name: 'Delete Kitchen' })).toHaveFocus()
  })
})

describe('delete buttons', () => {
  it('shows "Delete category" and "Delete for good" in red, like the other deletes', async () => {
    const { user } = setUp({ user: owner })
    await startEditing(user)

    expect(await screen.findByRole('button', { name: 'Delete Kitchen' })).toHaveClass('text-danger')
    await user.selectOptions(await showList(), 'Archived')
    expect(await screen.findByRole('button', { name: 'Delete Wash the Car for good' })).toHaveClass(
      'text-danger',
    )
  })
})

describe('archived chores', () => {
  async function openArchived(user) {
    await startEditing(user)
    await user.selectOptions(await showList(), 'Archived')
  }

  it('brings a chore back and says so', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['PATCH /api/tasks/20/reactivate'] = { body: { task: oldChore } }
    await openArchived(user)

    await user.click(await screen.findByRole('button', { name: 'Bring back Wash the Car' }))

    expect(await findMessage('status', 'Brought back Wash the Car.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/tasks/20/reactivate')).toHaveLength(1)
    expect(sentBodies(fetchMock, 'GET', '/api/tasks/archived')).toHaveLength(2)
    expect(sentBodies(fetchMock, 'GET', '/api/tasks')).toHaveLength(2)
  })

  it('follows the search', async () => {
    const { user } = setUp()
    await openArchived(user)
    await screen.findByRole('button', { name: 'Bring back Wash the Car' })

    await user.type(await openSearch(user), 'dust')

    expect(screen.getByText('No archived chores.')).toBeInTheDocument()
  })

  it('does not offer "delete for good" to an admin', async () => {
    const { user } = setUp()
    await openArchived(user)

    await screen.findByRole('button', { name: 'Bring back Wash the Car' })
    expect(
      screen.queryByRole('button', { name: 'Delete Wash the Car for good' }),
    ).not.toBeInTheDocument()
  })

  it('lets the owner delete for good only after typing the exact name', async () => {
    const { routes, fetchMock, user } = setUp({ user: owner })
    routes['DELETE /api/tasks/20'] = { body: { message: 'Task deleted.' } }
    await openArchived(user)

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
    await openArchived(user)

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
    await openArchived(user)

    await user.click(await screen.findByRole('button', { name: 'Delete Wash the Car for good' }))
    await user.type(screen.getByLabelText(/Type its name to confirm/), 'Wash the Car')
    await user.click(screen.getByRole('button', { name: 'Delete for good' }))

    expect(await findMessage('alert', 'Archive the task before deleting it.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('Archive the task before deleting it.')).not.toBeInTheDocument()
  })
})
