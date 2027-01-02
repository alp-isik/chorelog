// Edit mode on Chores: who sees it, the edit rows, the categories and the rooms, the row of choices
// and the archived chores, through the whole app with a fake API.

import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { AuthProvider } from '../auth/AuthProvider'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'
import { flatHome, houseWithFloors } from '../test/homes'

const NOW = '2026-12-18T10:00:00.000Z'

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
  requiresNote: false,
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
  requiresNote: false,
  options: [],
}

function setUp({ user = admin, path = '/', chores = [dishes], archived = [oldChore] } = {}) {
  markLogin()
  const routes = {
    'GET /api/auth/me': { body: { user } },
    'GET /api/chores': { body: { chores } },
    'GET /api/chores/archived': { body: { chores: archived } },
    'GET /api/categories': { body: { categories: [garden, kitchen] } },
  }
  const fetchMock = mockApi(routes)
  renderApp(path)
  return { routes, fetchMock, user: userEvent.setup() }
}

describe('"Delete this chore"', () => {
  it('deletes one that nobody ever logged, after a question', async () => {
    const { routes, fetchMock, user } = setUp({ chores: [dishes, walk] })
    routes['DELETE /api/chores/11'] = () => {
      routes['GET /api/chores'] = { body: { chores: [dishes] } }
      return { body: { message: 'Deleted.' } }
    }
    await startEditing(user)
    await user.click(await screen.findByRole('button', { name: 'Edit Walk' }))
    await user.click(await screen.findByRole('button', { name: 'Delete this chore' }))
    expect(sentBodies(fetchMock, 'DELETE', '/api/chores/11')).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Delete chore' }))

    expect(await findMessage('status', 'Deleted Walk.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Walk')).not.toBeInTheDocument())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Stop editing' })).toHaveFocus()
  })

  it('says why when somebody logged it meanwhile', async () => {
    const { routes, user } = setUp({ chores: [walk] })
    routes['DELETE /api/chores/11'] = () => {
      routes['GET /api/chores'] = { body: { chores: [{ ...walk, lastLoggedAt: NOW }] } }
      return { status: 400, body: { error: 'This chore has logs.' } }
    }
    await startEditing(user)
    await user.click(await screen.findByRole('button', { name: 'Edit Walk' }))
    await user.click(await screen.findByRole('button', { name: 'Delete this chore' }))
    await user.click(screen.getByRole('button', { name: 'Delete chore' }))

    expect(await findMessage('alert', 'This chore has logs.')).toBeInTheDocument()
  })

  it('is not there for one with logs', async () => {
    const { user } = setUp()
    await startEditing(user)
    await user.click(await screen.findByRole('button', { name: 'Edit Dishes' }))

    expect(await screen.findByRole('button', { name: 'Save' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete this chore' })).not.toBeInTheDocument()
  })
})

async function startEditing(user) {
  await user.click(await screen.findByRole('button', { name: 'Edit list' }))
}

// The row of places over the chores, the same in both modes.
const showRow = async () => within(await screen.findByRole('group', { name: 'Show chores' }))
const choicesOf = (row) => row.getAllByRole('radio').map((radio) => radio.parentElement.textContent)
// In a home with floors, All is a word over the row.
const pickedWord = () =>
  within(screen.getByRole('group', { name: 'Show a floor' })).getByRole('button', { current: true })
const picked = async () => (await showRow()).getByRole('radio', { checked: true })
const show = async (user, name) => user.click((await showRow()).getByRole('radio', { name }))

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
    expect(sentBodies(fetchMock, 'GET', '/api/chores/archived')).toHaveLength(0)
  })

  it('sends a member who opens the address of the edit list to the chores', async () => {
    setUp({ user: alpInFlat, path: '/admin' })

    expect(await screen.findByRole('button', { name: 'Log Dishes' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Dishes' })).not.toBeInTheDocument()
  })

  it('has one tools row: the search icon and the pencil, in that order', async () => {
    setUp()

    await screen.findByRole('button', { name: 'Log Dishes' })
    const pencil = screen.getByRole('button', { name: 'Edit list' })
    const row = within(pencil.parentElement.parentElement)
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
    markLogin()
    mockApi({
      'GET /api/auth/me': { body: { user: admin } },
      'GET /api/chores': { body: { chores: [dishes] } },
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
    const { user } = setUp({ chores: [dishes, walk] })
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
    routes['PATCH /api/chores/10/archive'] = { body: { chore: dishes } }
    await startEditing(user)

    await user.click(await screen.findByRole('button', { name: 'Archive Dishes' }))

    expect(
      await findMessage(
        'status',
        'Archived Dishes. To find it later, tap the pencil, then Archived.',
      ),
    ).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/10/archive')).toHaveLength(1)
    expect(sentBodies(fetchMock, 'GET', '/api/chores')).toHaveLength(2)
  })

  it('keeps an archived chore in its place, with the way back', async () => {
    const { routes, fetchMock, user } = setUp({ chores: [dishes, vacuum] })
    routes['PATCH /api/chores/10/archive'] = () => {
      routes['GET /api/chores'] = { body: { chores: [vacuum] } }
      return { body: { chore: dishes } }
    }
    routes['PATCH /api/chores/10/reactivate'] = () => {
      routes['GET /api/chores'] = { body: { chores: [dishes, vacuum] } }
      return { body: { chore: dishes } }
    }
    const names = () =>
      screen
        .getAllByRole('button', { name: /^(Archive|Bring back) / })
        .map((button) => button.getAttribute('aria-label'))
    await startEditing(user)
    await user.click(await screen.findByRole('button', { name: 'Archive Dishes' }))

    const back = await screen.findByRole('button', { name: 'Bring back Dishes' })
    expect(back).toHaveFocus()
    expect(names()).toEqual(['Bring back Dishes', 'Archive Vacuum'])
    expect(screen.queryByRole('button', { name: 'Edit Dishes' })).not.toBeInTheDocument()

    await user.click(back)
    expect(await findMessage('status', 'Brought back Dishes.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/10/reactivate')).toHaveLength(1)
    await waitFor(() => expect(names()).toEqual(['Archive Dishes', 'Archive Vacuum']))
  })

  it('takes an archived chore away when "Bring back" finds that it was deleted for good', async () => {
    const { routes, user } = setUp({ chores: [dishes, vacuum] })
    routes['PATCH /api/chores/10/archive'] = () => {
      routes['GET /api/chores'] = { body: { chores: [vacuum] } }
      return { body: { chore: dishes } }
    }
    routes['PATCH /api/chores/10/reactivate'] = {
      status: 404,
      body: { error: 'This chore is gone already.' },
    }
    await startEditing(user)
    await user.click(await screen.findByRole('button', { name: 'Archive Dishes' }))
    await user.click(await screen.findByRole('button', { name: 'Bring back Dishes' }))

    expect(await findMessage('status', 'This chore is gone already.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Dishes')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Stop editing' })).toHaveFocus()
  })

  it('says nothing is wrong when a slow archive works after the person left the page', async () => {
    const { routes, fetchMock, user } = setUp()
    let answer
    routes['PATCH /api/chores/10/archive'] = () => new Promise((resolve) => (answer = resolve))
    await startEditing(user)
    await user.click(await screen.findByRole('button', { name: 'Archive Dishes' }))
    await user.click(screen.getByRole('link', { name: 'People' }))
    await screen.findByRole('heading', { level: 1, name: 'People' })

    await act(async () => answer({ body: { chore: dishes } }))

    expect(
      await findMessage(
        'status',
        'Archived Dishes. To find it later, tap the pencil, then Archived.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Could not archive/)).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/10/archive')).toHaveLength(1)
  })

  it('shows the error of a failed archive in the row of the chore', async () => {
    const { routes, user } = setUp({ chores: [dishes, walk] })
    routes['PATCH /api/chores/11/archive'] = {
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
    const { routes, user } = setUp({ chores: [dishes, walk] })
    routes['PATCH /api/chores/11/archive'] = () => {
      routes['GET /api/chores'] = { body: { chores: [dishes] } }
      return { status: 404, body: { error: 'This chore is gone already.' } }
    }
    await startEditing(user)

    const archive = await screen.findByRole('button', { name: 'Archive Walk' })
    await user.click(archive)

    expect(await findMessage('status', 'This chore is gone already.')).toBeInTheDocument()
    await waitFor(() => expect(archive).not.toBeInTheDocument())
  })

  it('searches chores in edit mode too', async () => {
    const { user } = setUp({ chores: [dishes, walk] })
    await startEditing(user)

    await user.type(await openSearch(user), 'wal')

    expect(screen.getByRole('button', { name: 'Edit Walk' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Dishes' })).not.toBeInTheDocument()
    // While a search shows, empty categories and the add buttons step aside.
    expect(screen.queryByRole('heading', { name: 'Garden' })).not.toBeInTheDocument()
  })

  it('shows what is close to a search over the button to add it', async () => {
    const { user } = setUp({ chores: [dishes, walk] })
    await startEditing(user)

    await user.type(await openSearch(user), 'long walk')

    expect(screen.getByRole('heading', { name: 'Close to that' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit Walk' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Dishes' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add "long walk"' })).toBeInTheDocument()
  })

  it('offers to add a chore that a search does not find, only when all of them show', async () => {
    const { user } = setUp()
    await startEditing(user)

    await user.type(await openSearch(user), 'litter')
    await user.click(screen.getByRole('button', { name: 'Add "litter"' }))
    expect(await screen.findByLabelText('Name')).toHaveValue('litter')
    await user.click(screen.getByRole('button', { name: 'Close' }))

    await show(user, 'No points')
    expect(screen.getByText('No chores match.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add "litter"' })).not.toBeInTheDocument()
  })
})

describe('the row of places in edit mode', () => {
  it('is not there in a household with no chores, and the list says that it is empty', async () => {
    const { user } = setUp({ chores: [], archived: [] })
    await startEditing(user)

    expect(await screen.findByText('No chores yet.')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Show chores' })).not.toBeInTheDocument()
  })

  it('stays when the last chore is archived, as "Archived" is the way to it', async () => {
    const { user, routes } = setUp({ chores: [dishes] })
    await startEditing(user)
    routes['PATCH /api/chores/10/archive'] = () => {
      routes['GET /api/chores'] = { body: { chores: [] } }
      return { body: {} }
    }

    await user.click(screen.getByRole('button', { name: 'Archive Dishes' }))

    expect(await screen.findByRole('button', { name: 'Bring back Dishes' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Show chores' })).toBeInTheDocument()
    expect(screen.queryByText('No chores yet.')).not.toBeInTheDocument()
  })

  it('is there with the ones of edit mode when all chores are archived', async () => {
    const { user } = setUp({ chores: [], archived: [oldChore] })
    await startEditing(user)

    await screen.findByRole('group', { name: 'Show chores' })
    expect(choicesOf(await showRow())).toEqual([
      'All',
      'Not done in a while',
      'Archived',
      'No points',
    ])
  })

  it('keeps the picked place when the pencil goes on and off', async () => {
    const { user } = setUp({ chores: [dishes, walk] })
    await show(user, 'Kitchen')

    await startEditing(user)
    expect(await picked()).toHaveAccessibleName('Kitchen')
    expect(screen.getByRole('button', { name: 'Edit Dishes' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Walk' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Stop editing' }))
    expect(await picked()).toHaveAccessibleName('Kitchen')
  })

  it.each(['Archived', 'No points'])(
    'goes to All from "%s", which only edit mode has',
    async (name) => {
      const { user } = setUp({ chores: [dishes, walk] })
      await startEditing(user)
      await show(user, name)

      await user.click(screen.getByRole('button', { name: 'Stop editing' }))
      expect(await picked()).toHaveAccessibleName('All')
      expect((await showRow()).queryByRole('radio', { name })).not.toBeInTheDocument()
      await startEditing(user)
      expect(await picked()).toHaveAccessibleName('All')
    },
  )

  it('keeps the picked group when its last chore is archived, with the way back', async () => {
    const { user, routes } = setUp({ chores: [dishes, walk] })
    await startEditing(user)
    await show(user, 'Kitchen')
    routes['PATCH /api/chores/10/archive'] = () => {
      routes['GET /api/chores'] = { body: { chores: [walk] } }
      return { body: {} }
    }

    await user.click(screen.getByRole('button', { name: 'Archive Dishes' }))

    expect(await screen.findByRole('button', { name: 'Bring back Dishes' })).toHaveFocus()
    expect(await picked()).toHaveAccessibleName('Kitchen')
  })

  it('has no "No points" in a home that shows no points', async () => {
    const hidden = { ...admin, household: { ...admin.household, pointsHidden: true } }
    const { user } = setUp({ user: hidden, chores: [dishes, walk] })
    await startEditing(user)
    expect(choicesOf(await showRow()).slice(-2)).toEqual(['Not done in a while', 'Archived'])
  })

  it('"No points" shows only the chores that are just counted', async () => {
    const { user } = setUp({ chores: [dishes, walk] })
    await startEditing(user)

    await show(user, 'No points')

    expect(screen.getByRole('button', { name: 'Edit Walk' })).toBeInTheDocument()
    expect(screen.getByText('Just counted')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Dishes' })).not.toBeInTheDocument()
  })

  it('"Not done in a while" puts the oldest last log first, and never logged at the end', async () => {
    const { user } = setUp({ chores: [dishes, vacuum, walk] })
    await startEditing(user)

    await show(user, 'Not done in a while')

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

describe('a new chore in edit mode', () => {
  const mirror = { ...dishes, id: 40, name: 'Mirror', basePoints: 1 }

  // Adds Mirror with this button, at this place. fields: of the chore that the API then has.
  async function addMirror({ routes, user }, buttonName, place, fields) {
    const chore = { ...mirror, category: null, ...fields }
    await user.click(await screen.findByRole('button', { name: buttonName }))
    const sheet = within(screen.getByRole('dialog', { name: 'Add a chore' }))
    await user.type(sheet.getByLabelText('Name'), 'Mirror')
    await user.type(sheet.getByLabelText('Points'), '1')
    await user.selectOptions(sheet.getByLabelText('Where is it done?'), place)
    routes['POST /api/chores'] = () => {
      routes['GET /api/chores'] = { body: { chores: [dishes, chore] } }
      return { status: 201, body: { chore } }
    }
    await user.click(sheet.getByRole('button', { name: 'Add chore' }))
  }
  const message = () => findMessage('status', 'Added Mirror.')
  const nameFocused = () => waitFor(() => expect(screen.getByText('Mirror')).toHaveFocus())

  it('starts in the category of the button, also when the categories did not load', async () => {
    const laundry = { id: 4, name: 'Laundry' }
    const app = setUp({ chores: [dishes, { ...dishes, id: 30, name: 'Fold', category: laundry }] })
    app.routes['GET /api/rooms'] = { body: flatHome }
    app.routes['GET /api/categories'] = { status: 503, body: { error: 'Down.' } }
    await startEditing(app.user)

    await app.user.click(await screen.findByRole('button', { name: 'Add a chore to Laundry' }))

    expect(screen.getByLabelText('Where is it done?')).toHaveDisplayValue('Laundry')
  })

  it('comes into view with the focus, and the message is short where the button was', async () => {
    const app = setUp()
    await startEditing(app.user)
    await addMirror(app, 'Add a chore to Kitchen', 'Kitchen', { category: kitchen })

    expect(await message()).toHaveTextContent(/^Added Mirror\.$/)
    await nameFocused()
  })

  it('says where it is when that is another place, and shows all when it was not in the list', async () => {
    const app = setUp({ chores: [dishes, walk] })
    await startEditing(app.user)
    await show(app.user, 'Kitchen')
    await addMirror(app, 'Add a chore to Kitchen', 'Garden', { category: garden })

    expect(await message()).toHaveTextContent('Added Mirror. It is under Garden.')
    await nameFocused()
    expect(await picked()).toHaveAccessibleName('All')
  })

  it('shows all for one of the whole home that was added from a room', async () => {
    const app = setUp()
    app.routes['GET /api/rooms'] = { body: houseWithFloors }
    await startEditing(app.user)
    await show(app.user, 'Downstairs kitchen')
    const atHome = { roomScope: 'home', roomPoints: 1 }
    await addMirror(app, 'Add a chore to Downstairs kitchen', 'Whole home', atHome)

    expect(await message()).toHaveTextContent('Added Mirror. It is under Whole home.')
    await nameFocused()
  })

  it('comes into view on the floor that shows, also when its first room is on another one', async () => {
    const app = setUp()
    app.routes['GET /api/rooms'] = { body: houseWithFloors }
    await startEditing(app.user)
    await app.user.click(await screen.findByRole('button', { name: 'Upstairs' }))
    const anyBathroom = { roomScope: 'kind', roomKind: 'bathroom' }
    await addMirror(app, 'Add a chore to Upstairs bathroom', 'Any bathroom', anyBathroom)

    expect(await message()).toHaveTextContent(/^Added Mirror\.$/)
    await nameFocused()
  })
})

describe('categories', () => {
  it('has no way to make one by hand', async () => {
    const { user } = setUp()
    await startEditing(user)

    await screen.findByRole('heading', { name: 'Garden' })
    expect(screen.queryByLabelText('New category')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add' })).not.toBeInTheDocument()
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

  describe('with a typed name that is not saved', () => {
    async function typeNewName() {
      const app = setUp()
      app.routes['PATCH /api/categories/1'] = { body: { category: kitchen } }
      await startEditing(app.user)
      await app.user.click(await screen.findByRole('button', { name: 'Edit Kitchen' }))
      await app.user.type(screen.getByLabelText('New name for Kitchen'), ' stuff')
      const sent = () => sentBodies(app.fetchMock, 'PATCH', '/api/categories/1')
      return { ...app, sent }
    }

    it.each([
      ['another tab', 'link', 'History'],
      ['"Stop editing"', 'button', 'Stop editing'],
    ])('saves it after a tap on %s, and says so', async (_, role, name) => {
      const { user, sent } = await typeNewName()
      await user.click(screen.getByRole(role, { name }))

      expect(await findMessage('status', 'Renamed Kitchen to Kitchen stuff.')).toBeInTheDocument()
      expect(sent()).toEqual([{ name: 'Kitchen stuff' }])
    })

    it('saves nothing after "Cancel", and only once after "Save"', async () => {
      const { user, sent } = await typeNewName()
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(sent()).toEqual([])

      await user.click(screen.getByRole('button', { name: 'Edit Kitchen' }))
      await user.type(screen.getByLabelText('New name for Kitchen'), ' things')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      await findMessage('status', 'Renamed Kitchen to Kitchen things.')
      expect(sent()).toEqual([{ name: 'Kitchen things' }])
    })

    it('saves no empty name', async () => {
      const { user, sent } = await typeNewName()
      await user.clear(screen.getByLabelText('New name for Kitchen'))
      await user.click(screen.getByRole('button', { name: 'Stop editing' }))

      await screen.findByRole('button', { name: 'Edit list' })
      expect(sent()).toEqual([])
    })
  })

  it('keeps the form open while a slow save runs: a late answer would close the next one', async () => {
    const { routes, user } = setUp()
    let answer
    routes['PATCH /api/categories/1'] = () => new Promise((resolve) => (answer = resolve))
    await startEditing(user)
    await user.click(await screen.findByRole('button', { name: 'Edit Kitchen' }))
    await user.type(screen.getByLabelText('New name for Kitchen'), ' stuff')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByLabelText('New name for Kitchen')).toHaveValue('Kitchen stuff')

    answer({ body: { category: { id: 1, name: 'Kitchen stuff' } } })
    expect(await findMessage('status', 'Renamed Kitchen to Kitchen stuff.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Kitchen' })).toHaveFocus())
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
        routes['GET /api/chores'].body.chores = [{ ...dishes, category: picked }]
        routes['GET /api/categories'].body.categories = [garden, picked]
        return { body: { category: picked } }
      }
      await startEditing(user)
      await user.click(await screen.findByRole('button', { name: 'Edit Kitchen' }))

      const sheet = await openPictures(user, 'Picture: Kitchen')
      expect(sheet.getAllByRole('radio')).toHaveLength(59)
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
      const { routes, fetchMock, user } = setUp({ chores: [{ ...dishes, category: picked }] })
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

describe('a home with rooms', () => {
  const laundry = { id: 3, name: 'Laundry' }
  const trash = { id: 4, name: 'Trash' }
  const hobby = { id: 8, name: 'Hobby room', kind: null, floorId: 2, inWholeHome: true }
  const home = { ...houseWithFloors, rooms: [...houseWithFloors.rooms, hobby] }
  const inRoom = (id, name, fields) => ({ ...walk, id, name, ...fields })
  const chores = [
    walk,
    inRoom(30, 'Empty the bins', { category: trash }),
    inRoom(31, 'Fold', { category: laundry }),
    inRoom(32, 'Weed', { category: garden }),
    inRoom(33, 'Sort the paint', { roomScope: 'room', roomId: 8 }),
    inRoom(34, 'Clean the toilet', { roomScope: 'kind', roomKind: 'bathroom' }),
    inRoom(35, 'Mop', { roomScope: 'home', roomPoints: 1 }),
    // Its room is gone: it stands in its category.
    inRoom(36, 'Iron', { category: laundry, roomScope: 'room', roomId: 99 }),
    inRoom(37, 'Scrub', { roomScope: 'kind', roomKind: 'kitchen' }),
  ]

  function setUpHome() {
    const app = setUp({ chores })
    app.routes['GET /api/rooms'] = { body: home }
    app.routes['GET /api/categories'] = {
      // The API leaves out Kitchen: its chores stand in the room.
      body: { categories: [garden, laundry, trash] },
    }
    return app
  }
  const headings = (level) =>
    screen.getAllByRole('heading', { level }).map((heading) => heading.textContent)
  const button = (name) => screen.getByRole('button', { name })
  const sectionOf = (name) => within(button(name).closest('section'))
  const namesIn = (section) =>
    section
      .queryAllByRole('button', { name: /^Archive / })
      .map((one) => one.getAttribute('aria-label').replace('Archive ', ''))
  // The API has these rooms after the next save.
  function saveRooms(routes, next) {
    routes['PUT /api/rooms'] = () => {
      routes['GET /api/rooms'] = { body: next }
      return { body: next }
    }
  }

  it('has the order of the list to log from: the whole home, the floors, the rest', async () => {
    const { user } = setUpHome()
    await startEditing(user)

    await screen.findByRole('button', { name: 'Edit Downstairs' })
    expect(headings(2)).toEqual(['Whole home', 'Downstairs', 'Upstairs', 'Everything else'])
    expect(headings(3)).toEqual([
      'Kitchen',
      'Living room',
      'Hallway',
      'Bathroom',
      'Bedroom',
      'Office',
      'Bathroom',
      'Hobby room',
      'Laundry',
      'Trash',
      'Garden',
      'Other',
    ])
    expect(screen.queryByRole('heading', { name: /^(Your usual|Usual at home)$/ })).toBeNull()
    expect(namesIn(sectionOf('Edit Laundry'))).toEqual(['Fold', 'Iron'])
  })

  it('has a chore of every room once, under the whole home', async () => {
    const { user } = setUpHome()
    await startEditing(user)

    expect(await screen.findAllByRole('button', { name: 'Edit Mop' })).toHaveLength(1)
    expect(namesIn(sectionOf('Add a chore to Whole home'))).toEqual(['Mop'])
  })

  it('has a chore of any bathroom under each one, and says that it counts for both', async () => {
    const { user } = setUpHome()
    await startEditing(user)

    await screen.findByRole('button', { name: 'Edit Downstairs bathroom' })
    for (const name of ['Edit Downstairs bathroom', 'Edit Upstairs bathroom']) {
      expect(namesIn(sectionOf(name))).toEqual(['Clean the toilet'])
      expect(sectionOf(name).getByText('Both bathrooms')).toBeInTheDocument()
    }
    expect(sectionOf('Edit Hobby room').queryByText(/^Both/)).not.toBeInTheDocument()
  })

  it('has "Add a room" on each floor, and one "Add a floor"', async () => {
    const { user } = setUpHome()
    await startEditing(user)

    await user.click(await screen.findByRole('button', { name: 'Add a room to Upstairs' }))
    const sheet = within(screen.getByRole('dialog', { name: 'Add a room' }))
    expect(sheet.getByRole('combobox', { name: 'Floor' })).toHaveDisplayValue('Upstairs')
    await user.click(sheet.getByRole('button', { name: 'Close' }))

    await user.click(button('Add a floor'))
    expect(screen.getByRole('dialog', { name: 'Add a floor' })).toBeInTheDocument()
  })

  it('has no floor heading in a home with one floor, but the way to add one', async () => {
    const app = setUpHome()
    app.routes['GET /api/rooms'] = { body: flatHome }
    await startEditing(app.user)

    expect(await screen.findByRole('button', { name: 'Add a room' })).toBeInTheDocument()
    expect(button('Add a floor')).toBeInTheDocument()
    expect(headings(2).slice(0, 4)).toEqual(['Whole home', 'Kitchen', 'Bathroom', 'Balcony'])
  })

  it('renames a room from its heading, and loads the rooms and the chores again', async () => {
    const { routes, fetchMock, user } = setUpHome()
    const renamed = { ...home, rooms: home.rooms.with(-1, { ...hobby, name: 'Studio' }) }
    saveRooms(routes, renamed)
    await startEditing(user)
    await user.click(await screen.findByRole('button', { name: 'Edit Hobby room' }))
    await user.clear(screen.getByRole('textbox', { name: 'Name' }))
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Studio')
    await user.click(button('Save'))

    expect(await findMessage('status', 'Saved Studio.')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Edit Studio' })).toHaveFocus()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'GET', '/api/chores').length).toBeGreaterThan(1)
  })

  it('goes to All when the picked room is taken out, with the focus on the pencil', async () => {
    const { routes, user } = setUpHome()
    saveRooms(routes, houseWithFloors)
    await startEditing(user)
    await screen.findByRole('button', { name: 'Edit Hobby room' })
    await show(user, 'Hobby room')
    await user.click(button('Edit Hobby room'))
    await user.click(button('Take out this room'))
    await user.click(button('Take out room'))

    expect(await findMessage('status', 'Took out Hobby room. Its logs stay.')).toBeInTheDocument()
    await waitFor(() => expect(button('Stop editing')).toHaveFocus())
    expect(pickedWord()).toHaveAccessibleName('All')
  })

  it('keeps an open sheet and its text when somebody else changed the rooms', async () => {
    const { routes, user } = setUpHome()
    routes['PUT /api/rooms'] = () => {
      const rooms = home.rooms.filter((room) => room !== hobby)
      routes['GET /api/rooms'] = { body: { ...home, rooms } }
      return { status: 409, body: { error: 'Someone just changed the rooms.' } }
    }
    await startEditing(user)
    await screen.findByRole('button', { name: 'Edit Hobby room' })
    await user.click(button('Edit Upstairs'))
    const name = screen.getByRole('textbox', { name: 'Name of the floor' })
    await user.type(name, ' and attic')
    await user.click(button('Save'))

    await waitFor(() => expect(screen.queryByLabelText('Edit Hobby room')).not.toBeInTheDocument())
    expect(await screen.findByText(/^Someone just changed the rooms/)).toBeInTheDocument()
    expect(name).toBeInTheDocument()
    expect(name).toHaveValue('Upstairs and attic')
  })

  describe('one picked room', () => {
    it('has its own chores, and says where the ones of every room are', async () => {
      const { user } = setUpHome()
      await startEditing(user)
      await screen.findByRole('button', { name: 'Edit Hobby room' })
      await show(user, 'Upstairs bathroom')

      expect(headings(2)).toEqual(['Upstairs bathroom'])
      expect(namesIn(screen)).toEqual(['Clean the toilet'])
      expect(button('Add a chore to Upstairs bathroom')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^Add a (room|floor)/ })).toBeNull()

      await user.click(button('Mop is under Whole home'))
      expect(await picked()).toHaveAccessibleName('Whole home')
      expect(await picked()).toHaveFocus()
      expect(namesIn(screen)).toEqual(['Mop'])
    })
  })

  it('shows one floor of the list with its word, with the ways to edit it and to add there', async () => {
    const { user } = setUpHome()
    await startEditing(user)
    await screen.findByRole('button', { name: 'Edit Hobby room' })
    await user.click(button('Downstairs'))

    expect(button('Downstairs')).toHaveFocus()
    expect(button('Edit Downstairs')).toBeInTheDocument()
    expect(button('Add a chore to Downstairs bathroom')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Hobby room' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add a floor' })).not.toBeInTheDocument()

    // The other mode has the same floor.
    await user.click(button('Stop editing'))
    expect(pickedWord()).toHaveAccessibleName('Downstairs')
    expect(screen.getByRole('heading', { name: 'Downstairs' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Upstairs' })).not.toBeInTheDocument()
  })

  it('shows only what a search finds, each chore once and with no way to add', async () => {
    const { user } = setUpHome()
    await startEditing(user)
    await screen.findByRole('button', { name: 'Edit Hobby room' })
    await show(user, 'Hobby room')

    await user.type(await openSearch(user), 'toilet')

    expect(pickedWord()).toHaveAccessibleName('All')
    expect(namesIn(screen)).toEqual(['Clean the toilet'])
    expect(screen.queryByRole('button', { name: /^Add / })).not.toBeInTheDocument()
  })

  it.each([
    ['Hobby room', 'room 8'],
    ['Upstairs bathroom', 'kind bathroom'],
    ['Whole home', 'home'],
    ['Garden', 'category 2'],
  ])('"Add a chore" under %s starts there', async (name, value) => {
    const { user } = setUpHome()
    await startEditing(user)

    await user.click(await screen.findByRole('button', { name: `Add a chore to ${name}` }))
    expect(await screen.findByLabelText('Where is it done?')).toHaveValue(value)
  })

  it('has no card that leads to another page', async () => {
    const { user } = setUpHome()
    await startEditing(user)

    await screen.findByRole('button', { name: 'Edit Downstairs' })
    expect(screen.queryByRole('button', { name: /your rooms/i })).not.toBeInTheDocument()
  })
})

describe('a home without rooms', () => {
  it('offers to add them behind the pencil, and comes back to edit mode', async () => {
    const { user } = setUp()
    await startEditing(user)

    await user.click(await screen.findByRole('button', { name: 'Add your rooms' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Rooms' })).toHaveFocus()
    await user.click(screen.getByRole('link', { name: 'Back to Chores' }))

    expect(await screen.findByRole('button', { name: 'Stop editing' })).toBeInTheDocument()
  })

  it('goes back to edit mode after the first save of the rooms too', async () => {
    const { routes, user } = setUp()
    routes['PUT /api/rooms'] = {
      body: { floors: [], rooms: [{ id: 1, name: 'Kitchen', kind: 'kitchen', floorId: null }] },
    }
    await startEditing(user)
    await user.click(await screen.findByRole('button', { name: 'Add your rooms' }))
    await user.click(await screen.findByRole('checkbox', { name: 'Kitchen' }))
    await user.click(screen.getByRole('button', { name: 'Save rooms' }))

    expect(await screen.findByRole('button', { name: 'Stop editing' })).toBeInTheDocument()
    expect(await findMessage('status', 'Saved your rooms.')).toBeInTheDocument()
  })
})

describe('delete buttons', () => {
  it('shows the delete of a category and "Delete for good" in red, like the other deletes', async () => {
    const { user } = setUp({ user: owner })
    await startEditing(user)

    expect(await screen.findByRole('button', { name: 'Delete Kitchen' })).toHaveClass('text-danger')
    await show(user, 'Archived')
    expect(await screen.findByRole('button', { name: 'Delete Wash the Car for good' })).toHaveClass(
      'text-danger',
    )
  })
})

describe('archived chores', () => {
  async function openArchived(user) {
    await startEditing(user)
    await show(user, 'Archived')
  }

  it('brings a chore back and says so', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['PATCH /api/chores/20/reactivate'] = { body: { chore: oldChore } }
    await openArchived(user)

    await user.click(await screen.findByRole('button', { name: 'Bring back Wash the Car' }))

    expect(await findMessage('status', 'Brought back Wash the Car.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/20/reactivate')).toHaveLength(1)
    expect(sentBodies(fetchMock, 'GET', '/api/chores/archived')).toHaveLength(2)
    expect(sentBodies(fetchMock, 'GET', '/api/chores')).toHaveLength(2)
  })

  it('follows the search, and says when nothing matches', async () => {
    const { user } = setUp()
    await openArchived(user)
    await screen.findByRole('button', { name: 'Bring back Wash the Car' })

    await user.type(await openSearch(user), 'dust')

    expect(screen.getByText('No chores match.')).toBeInTheDocument()
    expect(screen.queryByText('No archived chores.')).not.toBeInTheDocument()
  })

  it('says when there are none', async () => {
    const { user } = setUp({ archived: [] })
    await openArchived(user)

    expect(await screen.findByText('No archived chores.')).toBeInTheDocument()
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
    routes['DELETE /api/chores/20'] = { body: { message: 'Chore deleted.' } }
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

    expect(sentBodies(fetchMock, 'DELETE', '/api/chores/20')).toEqual([
      { confirmName: 'Wash the Car' },
    ])
  })

  it('keeps "Delete for good" busy while the delete runs', async () => {
    const { routes, fetchMock, user } = setUp({ user: owner })
    let answerDelete
    routes['DELETE /api/chores/20'] = () =>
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
    expect(busyButton).toHaveTextContent('Deleting…')
    answerDelete({ body: { message: 'Chore deleted.' } })

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Archived chores' })).toHaveFocus(),
    )
    expect(sentBodies(fetchMock, 'DELETE', '/api/chores/20')).toHaveLength(1)
  })

  it('never says "Deleting…" while it brings a chore back', async () => {
    const { routes, user } = setUp({ user: owner })
    let answer
    routes['PATCH /api/chores/20/reactivate'] = () => new Promise((resolve) => (answer = resolve))
    await openArchived(user)
    await user.click(await screen.findByRole('button', { name: 'Delete Wash the Car for good' }))

    await user.click(screen.getByRole('button', { name: 'Bring back Wash the Car' }))

    expect(screen.getByRole('button', { name: 'Delete for good' })).toBeInTheDocument()
    answer({ body: { chore: oldChore } })
    expect(await findMessage('status', 'Brought back Wash the Car.')).toBeInTheDocument()
  })

  it('shows the new name when the delete fails because the chore was renamed', async () => {
    const { routes, user } = setUp({ user: owner })
    const text = 'This chore has another name now. Type the new one to delete it.'
    routes['DELETE /api/chores/20'] = { status: 400, body: { error: text } }
    await openArchived(user)
    await user.click(await screen.findByRole('button', { name: 'Delete Wash the Car for good' }))
    await user.type(screen.getByLabelText(/Type its name to confirm/), 'Wash the Car')
    routes['GET /api/chores/archived'] = {
      body: { chores: [{ ...oldChore, name: 'Wash the Van' }] },
    }

    await user.click(screen.getByRole('button', { name: 'Delete for good' }))

    expect(await findMessage('alert', text)).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Bring back Wash the Van' })).toBeVisible()
    expect(screen.getByLabelText(/Wash the Van and all its logs/)).toHaveValue('Wash the Car')
    expect(screen.getByLabelText(/Wash the Van and all its logs/)).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Delete for good' })).toBeDisabled()
  })

  it('shows the API error when the delete fails', async () => {
    const { routes, user } = setUp({ user: owner })
    routes['DELETE /api/chores/20'] = {
      status: 400,
      body: { error: 'This chore has logs. Archive it first, then delete it for good.' },
    }
    await openArchived(user)

    await user.click(await screen.findByRole('button', { name: 'Delete Wash the Car for good' }))
    await user.type(screen.getByLabelText(/Type its name to confirm/), 'Wash the Car')
    await user.click(screen.getByRole('button', { name: 'Delete for good' }))

    expect(
      await findMessage('alert', 'This chore has logs. Archive it first, then delete it for good.'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(
      screen.queryByText('This chore has logs. Archive it first, then delete it for good.'),
    ).not.toBeInTheDocument()
  })
})
