// The log sheet, through the whole app with a fake API: the kinds of dinner, a list with
// one level, a chore with no list, a new name, your log of earlier today, and the small
// sheet that changes a name.

import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies, sentIds } from '../test/helpers'

const admin = { ...alpInFlat, role: 'admin' }

// An option as the API sends it. fields: what is not the same for all.
function option(id, label, fields = {}) {
  return {
    id,
    label,
    points: 2,
    followsPoints: true,
    parentId: null,
    kindKey: null,
    isActive: true,
    timesLately: 0,
    lastLoggedAt: null,
    ...fields,
  }
}

// "Make dinner", 2 points at medium priority (x2): 10 kinds, with dishes under Pasta,
// Pizza and Other. Takeaway is worth 1.
const dinner = {
  id: 18,
  name: 'Make dinner',
  basePoints: 2,
  priority: 'medium',
  hasOptions: true,
  membersAddOptions: true,
  requiresNote: false,
  category: null,
  options: [
    option(1, 'Pasta', { kindKey: 'pasta' }),
    option(2, 'Tacos and wraps', { kindKey: 'wraps' }),
    option(3, 'Pizza', { kindKey: 'pizza', points: 3, followsPoints: false }),
    option(4, 'Soup and noodles', { kindKey: 'soup' }),
    option(5, 'Curry and stew', { kindKey: 'stew' }),
    option(6, 'Rice', { kindKey: 'rice' }),
    option(7, 'Meat', { kindKey: 'meat' }),
    option(8, 'Fish', { kindKey: 'fish' }),
    option(9, 'Takeaway', { kindKey: 'takeaway', points: 1, followsPoints: false }),
    option(10, 'Other', { kindKey: 'other' }),
    option(20, 'Carbonara', { parentId: 1, timesLately: 2 }),
    option(21, 'Bolognese', { parentId: 1, timesLately: 5 }),
    option(22, 'Lobster pasta', { parentId: 1, points: 6, followsPoints: false }),
    option(23, 'Old pasta', { parentId: 1, isActive: false }),
    option(30, 'Frozen pizza', { parentId: 3, points: 3 }),
    option(40, 'Butter chiken', { parentId: 10 }),
  ],
}

const gym = {
  id: 11,
  name: 'Gym time',
  basePoints: 5,
  priority: 'low',
  hasOptions: false,
  membersAddOptions: false,
  requiresNote: false,
  category: null,
  options: [],
}

const cats = {
  ...gym,
  id: 12,
  name: 'Feed the cats',
  basePoints: 0,
  hasOptions: true,
  options: [
    option(51, 'Wet food', { points: 1, followsPoints: false }),
    option(52, 'Dry food', { points: 3, followsPoints: false }),
  ],
}

const vacuum = { ...gym, id: 13, name: 'Vacuum', basePoints: 4 }

function setUp({ user = alpInFlat, chores = [dinner] } = {}) {
  markLogin()
  const routes = {
    'GET /api/auth/me': { body: { user } },
    'GET /api/chores': { body: { chores } },
    'GET /api/logs?days=30': { body: { logs: [] } },
  }
  for (const chore of chores) {
    routes[`POST /api/chores/${chore.id}/logs`] = ({ body }) => logged(chore, JSON.parse(body))
  }
  const [chore] = chores
  routes['PATCH /api/logs/99'] = ({ body }) => ({
    ...logged(chore, JSON.parse(body)),
    status: 200,
  })
  const fetchMock = mockApi(routes)
  renderApp('/')
  return { routes, fetchMock, user: userEvent.setup() }
}

function logged(chore, body) {
  const picked = chore.options.find((item) => item.id === body.selectedOptionId) ?? null
  const log = {
    id: 99,
    chore,
    option: picked,
    quantity: body.quantity,
    note: body.note ?? null,
    pointsEarned: (picked?.points ?? 2) * 2 * body.quantity,
    doneAt: body.doneAt ?? new Date().toISOString(),
  }
  return { status: 201, body: { log } }
}

const logsOf = (fetchMock, chore) => sentBodies(fetchMock, 'POST', `/api/chores/${chore.id}/logs`)
// What was put on the log after the tap on its kind.
const changesOf = (fetchMock) => sentBodies(fetchMock, 'PATCH', '/api/logs/99')
const addsOf = (fetchMock, chore) =>
  sentBodies(fetchMock, 'POST', `/api/chores/${chore.id}/options`)

// The check of a chore with a list or a needed note.
async function openSheet(user, chore) {
  await user.click(await screen.findByRole('button', { name: `Log ${chore.name}` }))
  return screen.getByRole('dialog', { name: chore.name })
}

// "⋯" of a chore whose check logs at once.
async function openMore(user, chore) {
  await user.click(await screen.findByRole('button', { name: `More for ${chore.name}` }))
  return screen.getByRole('dialog', { name: chore.name })
}

// A button in the sheet on top, or in the one under it, or else on the page. A browser
// hides the page behind an open sheet, jsdom does not.
function button(name) {
  const sheet = screen
    .queryAllByRole('dialog')
    .findLast((dialog) => within(dialog).queryAllByRole('button', { name }).length > 0)
  return within(sheet ?? document.body).getByRole('button', { name })
}

// The names in the sheet, as they show: not what is under a closed "More".
function shownNames() {
  const lists = screen.getAllByRole('list').filter((list) => list.closest('dialog'))
  return lists
    .flatMap((list) => within(list).getAllByRole('button'))
    .map((item) => item.getAttribute('aria-label') ?? item.textContent)
}

// jsdom tells the page about a step back a moment later.
async function goBack() {
  await act(async () => {
    const done = new Promise((resolve) =>
      window.addEventListener('popstate', resolve, { once: true }),
    )
    window.history.back()
    await done
  })
}

const stepsInHistory = (count) =>
  waitFor(() => expect(window.history.state?.sheetStep ?? 0).toBe(count))

afterEach(() => vi.useRealTimers())

describe('the kinds of dinner', () => {
  it('shows only 8 kinds, the rest under "More", and the points once', async () => {
    const { user } = setUp()

    const sheet = await openSheet(user, dinner)

    expect(shownNames()).toEqual([
      'Pasta, open',
      'Tacos and wraps, open',
      'Pizza, 6 pts, open',
      'Soup and noodles, open',
      'Curry and stew, open',
      'Rice, open',
      'Meat, open',
      'Fish, open',
    ])
    expect(within(sheet).getByText('4 pts. Pick one.', { selector: 'p' })).toBeInTheDocument()
    await user.click(button('More'))
    expect(shownNames().slice(8)).toEqual(['Takeaway, 2 pts', 'Other, open', 'Your own'])
  })

  it('moves a kind up only when it was logged 3 times more, with its dishes', async () => {
    const times = { Fish: 3, 'Butter chiken': 9, Rice: 2 }
    const options = dinner.options.map((item) => ({
      ...item,
      timesLately: times[item.label] ?? 0,
    }))
    const { user } = setUp({ chores: [{ ...dinner, options }] })

    await openSheet(user, dinner)
    await user.click(button('More'))

    // Fish passes all with 0, but not Rice with 2. Other stays last.
    expect(shownNames().map((name) => name.split(',')[0])).toEqual([
      'Pasta',
      'Tacos and wraps',
      'Pizza',
      'Soup and noodles',
      'Curry and stew',
      'Rice',
      'Fish',
      'Meat',
      'Takeaway',
      'Other',
      'Your own',
    ])
  })

  it('a kind opens its dishes, the most made first, and a tap logs one', async () => {
    const { fetchMock, user } = setUp()

    await openSheet(user, dinner)
    await user.click(button('Pasta, open'))

    expect(screen.getByRole('dialog', { name: 'Pasta' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Pasta' })).toHaveFocus()
    // One idea fills the kind up to 4. The removed dish is not there.
    expect(shownNames()).toEqual([
      'Bolognese',
      'Carbonara',
      'Lobster pasta, 12 pts',
      'Lasagne',
      'Your own',
    ])
    await user.click(button('Carbonara'))

    expect(await findMessage('status', 'Logged Make dinner: Carbonara')).toBeInTheDocument()
    expect(logsOf(fetchMock, dinner)).toEqual([{ quantity: 1, selectedOptionId: 1 }])
    expect(changesOf(fetchMock)).toEqual([expect.objectContaining({ selectedOptionId: 20 })])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(button('Log Make dinner')).toHaveFocus()
  })

  it('a dish says when it was logged last, and a kind says nothing', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-17T19:00:00Z'), toFake: ['Date'] })
    const lastLogs = {
      Carbonara: '2026-12-16T18:00:00Z',
      'Lobster pasta': '2026-12-03T18:00:00Z',
      'Frozen pizza': '2025-12-24T18:00:00Z',
      Pizza: '2026-12-10T18:00:00Z',
      Takeaway: '2026-12-17T17:00:00Z',
    }
    const options = dinner.options.map((item) => ({
      ...item,
      lastLoggedAt: lastLogs[item.label] ?? null,
    }))
    const { user } = setUp({ chores: [{ ...dinner, options }] })

    await openSheet(user, dinner)
    await user.click(button('More'))
    expect(shownNames()).toContain('Pizza, 6 pts, open')
    expect(button('Takeaway, 2 pts, last today')).toHaveTextContent('Takeaway 2 pts today')
    await user.click(button('Pasta, open'))
    expect(shownNames().slice(0, 3)).toEqual([
      'Bolognese',
      'Carbonara, last yesterday',
      expect.stringMatching(/^Lobster pasta, 12 pts, last (3 Dec|Dec 3)$/),
    ])
    await user.click(button('Back'))
    await user.click(button('Pizza, 6 pts, open'))
    expect(button(/^Frozen pizza, last .*2025$/)).toBeInTheDocument()
  })

  it('Takeaway logs with one tap', async () => {
    const { fetchMock, user } = setUp()

    await openSheet(user, dinner)
    await user.click(button('More'))
    await user.click(button('Takeaway, 2 pts'))

    await waitFor(() =>
      expect(logsOf(fetchMock, dinner)).toEqual([{ quantity: 1, selectedOptionId: 9 }]),
    )
  })

  it('goes to the first screen when someone removes the open kind', async () => {
    const { routes, user } = setUp()
    routes['POST /api/chores/18/options'] = () => {
      const options = dinner.options.filter((item) => item.id !== 8)
      routes['GET /api/chores'] = { body: { chores: [{ ...dinner, options }] } }
      return { status: 400, body: { error: 'That kind is not on the list of this chore.' } }
    }

    await openSheet(user, dinner)
    await user.click(button('Fish, open'))
    await stepsInHistory(2)
    await user.click(button('Salmon'))

    expect(await screen.findByRole('dialog', { name: 'Make dinner' })).toBeInTheDocument()
    expect(await findMessage('alert', 'That kind is not on the list')).toBeInTheDocument()
    // One Back closes the sheet: no step is left for the kind that is gone.
    await stepsInHistory(1)
  })

  it("the arrow and the phone's Back go to the kinds, then Back closes the sheet", async () => {
    const { user } = setUp()
    await openSheet(user, dinner)
    await stepsInHistory(1)

    await user.click(button('Pasta, open'))
    await stepsInHistory(2)
    await user.click(button('Back'))
    expect(screen.getByRole('heading', { name: 'Make dinner' })).toHaveFocus()
    await stepsInHistory(1)

    await user.click(button('Fish, open'))
    await stepsInHistory(2)
    await goBack()
    expect(screen.getByRole('dialog', { name: 'Make dinner' })).toBeInTheDocument()
    await stepsInHistory(1)
    await goBack()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await stepsInHistory(0)
    expect(screen.getByRole('heading', { level: 1, name: 'Chores' })).toBeInTheDocument()
  })
})

describe('a tap on a kind saves it', () => {
  const openPasta = async (user) => {
    await openSheet(user, dinner)
    await user.click(button('Pasta, open'))
  }
  const loggedPasta = () => screen.findByText(/^You logged Pasta at/)

  // A fake answer that waits until the test gives it.
  function answerLater(routes, key) {
    const waiting = []
    routes[key] = () => new Promise((resolve) => waiting.push(resolve))
    return (answer) => act(async () => waiting.shift()(answer))
  }

  it('at once, and Done and the cross leave it as it is', async () => {
    const { fetchMock, user } = setUp()

    await openPasta(user)
    expect(await findMessage('status', 'Logged Make dinner: Pasta, +4 pts')).toBeInTheDocument()
    expect(await loggedPasta()).toBeInTheDocument()
    expect(screen.getByText('Which pasta?')).toBeInTheDocument()
    expect(screen.getByText('Only if you want.')).toBeInTheDocument()
    expect(screen.getByText('4 pts.', { selector: 'p' })).toBeInTheDocument()
    await user.click(button('Done'))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(logsOf(fetchMock, dinner)).toEqual([{ quantity: 1, selectedOptionId: 1 }])
    expect(changesOf(fetchMock)).toEqual([])
  })

  it('and a dish with points of its own changes the points of that log', async () => {
    const { fetchMock, user } = setUp()

    await openPasta(user)
    await loggedPasta()
    await user.click(button('Lobster pasta, 12 pts'))

    expect(
      await findMessage('status', 'Logged Make dinner: Lobster pasta, +12 pts'),
    ).toBeInTheDocument()
    expect(logsOf(fetchMock, dinner)).toHaveLength(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('with no word of points in a household that hides them', async () => {
    const hidden = { ...alpInFlat, household: { ...alpInFlat.household, pointsHidden: true } }
    const { user } = setUp({ user: hidden })

    await openPasta(user)

    expect(await findMessage('status', 'Logged Make dinner: Pasta.')).toBeInTheDocument()
    expect(within(screen.getByRole('dialog')).queryByText(/pts/)).not.toBeInTheDocument()
  })

  it('under Other without a name', async () => {
    const { fetchMock, user } = setUp()

    await openSheet(user, dinner)
    await user.click(button('More'))
    await user.click(button('Other, open'))

    expect(await screen.findByText(/^You logged it at/)).toBeInTheDocument()
    expect(screen.getByText('Which one?')).toBeInTheDocument()
    expect(logsOf(fetchMock, dinner)).toEqual([{ quantity: 1 }])
  })

  it('with the day, the amount and the note that were picked before', async () => {
    const { fetchMock, user } = setUp()

    await openSheet(user, dinner)
    await user.click(button('Another day, amount or note'))
    await user.click(button('One more'))
    await user.type(screen.getByLabelText('Note'), 'With Mia')
    await user.click(screen.getByRole('radio', { name: 'Yesterday' }))
    await user.click(button('Pizza, 12 pts, open'))

    expect(await screen.findByText('You logged Pizza 2× for yesterday')).toBeInTheDocument()
    expect(logsOf(fetchMock, dinner)).toEqual([
      { quantity: 2, note: 'With Mia', selectedOptionId: 3, doneAt: expect.any(String) },
    ])
  })

  it('and an amount after it goes on that log by itself, also with a quick cross', async () => {
    const { fetchMock, user } = setUp()

    await openPasta(user)
    await loggedPasta()
    await user.click(button('Another day, amount or note'))
    await user.click(button('One more'))
    expect(await screen.findByText(/^You logged Pasta 2× at/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Note'), 'Yum')
    await user.click(button('Close'))

    await waitFor(() => expect(changesOf(fetchMock)).toHaveLength(2))
    expect(changesOf(fetchMock)[1]).toMatchObject({
      quantity: 2,
      note: 'Yum',
      selectedOptionId: 1,
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(logsOf(fetchMock, dinner)).toHaveLength(1)
  })

  it('and a dish before the answer waits for it', async () => {
    const { routes, fetchMock, user } = setUp()
    const answer = answerLater(routes, 'POST /api/chores/18/logs')

    await openPasta(user)
    expect(screen.getByText('Logging Pasta…')).toBeInTheDocument()
    await user.click(button('Carbonara'))
    expect(changesOf(fetchMock)).toEqual([])
    await answer(logged(dinner, { quantity: 1, selectedOptionId: 1 }))

    expect(await findMessage('status', 'Logged Make dinner: Carbonara')).toBeInTheDocument()
    expect(logsOf(fetchMock, dinner)).toHaveLength(1)
    expect(changesOf(fetchMock)).toHaveLength(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('and says so when it could not, and a second try is the same log', async () => {
    const { routes, fetchMock, user } = setUp()
    const works = routes['POST /api/chores/18/logs']
    routes['POST /api/chores/18/logs'] = () => {
      throw new TypeError('Failed to fetch')
    }

    await openPasta(user)
    expect(await findMessage('alert', 'Not logged: no connection.')).toBeInTheDocument()
    expect(screen.queryByText(/^You logged/)).not.toBeInTheDocument()
    routes['POST /api/chores/18/logs'] = works
    await user.click(button('Try again'))

    expect(await findMessage('status', 'Logged Make dinner: Pasta')).toBeInTheDocument()
    const ids = sentIds(fetchMock, '/api/chores/18/logs')
    expect(ids).toHaveLength(2)
    expect(ids[0]).toBe(ids[1])
  })

  it('and a dish after a lost answer goes on the log that was saved after all', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/chores/18/logs'] = () => {
      throw new TypeError('Failed to fetch')
    }
    await openPasta(user)
    await findMessage('alert', 'Not logged: no connection.')
    // The API has it from the first try, as Pasta.
    routes['POST /api/chores/18/logs'] = () => logged(dinner, { quantity: 1, selectedOptionId: 1 })
    await user.click(button('Carbonara'))

    expect(await findMessage('status', 'Logged Make dinner: Carbonara')).toBeInTheDocument()
    expect(changesOf(fetchMock)).toHaveLength(1)
    expect(new Set(sentIds(fetchMock, '/api/chores/18/logs')).size).toBe(1)
  })

  it('and a dish with no connection leaves the kind logged, and says so', async () => {
    const { routes, fetchMock, user } = setUp()
    const works = routes['PATCH /api/logs/99']
    routes['PATCH /api/logs/99'] = () => {
      throw new TypeError('Failed to fetch')
    }

    await openPasta(user)
    await loggedPasta()
    await user.click(button('Carbonara'))
    expect(
      await findMessage('alert', 'Not changed: no connection. Make dinner: Pasta is still logged.'),
    ).toBeInTheDocument()
    expect(await loggedPasta()).toBeInTheDocument()
    routes['PATCH /api/logs/99'] = works
    await user.click(button('Try again'))

    expect(await findMessage('status', 'Logged Make dinner: Carbonara')).toBeInTheDocument()
    expect(logsOf(fetchMock, dinner)).toHaveLength(1)
  })

  it('and another kind corrects the log, the same one again only opens', async () => {
    const { fetchMock, user } = setUp()

    await openPasta(user)
    await loggedPasta()
    await user.click(button('Back'))
    await user.click(button('Pasta, open'))
    expect(changesOf(fetchMock)).toEqual([])
    await user.click(button('Back'))
    await user.click(button('Fish, open'))

    expect(await screen.findByText(/^You logged Fish at/)).toBeInTheDocument()
    expect(changesOf(fetchMock)).toEqual([expect.objectContaining({ selectedOptionId: 8 })])
    expect(logsOf(fetchMock, dinner)).toHaveLength(1)
  })

  it('and Undo goes back to the kinds with nothing logged, so the next tap is a new log', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['DELETE /api/logs/99'] = { body: { message: 'Log deleted.' } }

    await openPasta(user)
    await loggedPasta()
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Undo/ }))

    expect(await screen.findByRole('dialog', { name: 'Make dinner' })).toBeInTheDocument()
    expect(await findMessage('status', 'Removed Make dinner: Pasta, -4 pts')).toBeInTheDocument()
    expect(screen.queryByText(/^You logged/)).not.toBeInTheDocument()
    await user.click(button('Fish, open'))
    await screen.findByText(/^You logged Fish at/)
    expect(new Set(sentIds(fetchMock, '/api/chores/18/logs')).size).toBe(2)
    expect(changesOf(fetchMock)).toEqual([])
  })

  it('but not with the pencil, and not without a note that is needed', async () => {
    const { fetchMock, user } = setUp({
      user: admin,
      chores: [{ ...dinner, requiresNote: true }],
    })

    await openSheet(user, dinner)
    await user.click(button('Pasta, open'))
    expect(screen.getByText('This chore needs a note.')).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Make dinner' })).toBeInTheDocument()
    await user.click(button('Edit list'))
    await user.click(button('Pasta, open'))

    expect(screen.getByRole('dialog', { name: 'Pasta' })).toBeInTheDocument()
    expect(logsOf(fetchMock, dinner)).toEqual([])
  })
})

it('an empty Other opens too, so a dish can be added in it', async () => {
  const options = dinner.options.filter((item) => item.label !== 'Butter chiken')
  const { user } = setUp({ chores: [{ ...dinner, options }] })

  await openSheet(user, dinner)
  await user.click(button('More'))
  await user.click(button('Other, open'))

  expect(shownNames()).toEqual(['Your own'])
  expect(screen.queryByText('Pick one.', { selector: 'p' })).not.toBeInTheDocument()
  expect(button('Done')).toBeInTheDocument()
})

describe('a dinner with a fixed list', () => {
  const fixed = { ...dinner, membersAddOptions: false }

  it('still logs a kind without a dish, and has the points once', async () => {
    const { fetchMock, user } = setUp({ chores: [fixed] })

    const sheet = await openSheet(user, fixed)
    expect(within(sheet).getByText('4 pts. Pick one.', { selector: 'p' })).toBeInTheDocument()
    expect(within(sheet).queryByRole('button', { name: 'Just log it' })).not.toBeInTheDocument()
    await user.click(button('Pasta, open'))
    expect(screen.queryByRole('button', { name: 'Your own' })).not.toBeInTheDocument()
    await user.click(button(/^Just pasta, \+4\spts$/))

    await waitFor(() =>
      expect(logsOf(fetchMock, fixed)).toEqual([{ quantity: 1, selectedOptionId: 1 }]),
    )
  })

  it('under Other only a dish can be picked', async () => {
    const { user } = setUp({ chores: [fixed] })

    await openSheet(user, fixed)
    await user.click(button('More'))
    await user.click(button('Other, open'))

    expect(shownNames()).toEqual(['Butter chiken'])
    expect(screen.queryByRole('button', { name: /^Just/ })).not.toBeInTheDocument()
  })

  it('an admin renames a dish that followed the points of the chore', async () => {
    const { routes, fetchMock, user } = setUp({ user: admin, chores: [fixed] })
    routes['PATCH /api/chores/18/options/20'] = { body: { option: {} } }

    await openSheet(user, fixed)
    await user.click(button('Pasta, open'))
    await user.click(button('Edit list'))
    await user.click(button('Edit Carbonara'))
    const small = screen.getByRole('dialog', { name: 'Carbonara' })
    expect(within(small).getByLabelText('Points')).toHaveValue('2')
    await user.type(within(small).getByLabelText('Name'), ' al limone')
    await user.click(within(small).getByRole('button', { name: 'Save' }))

    await findMessage('status', 'Saved Carbonara al limone.')
    expect(sentBodies(fetchMock, 'PATCH', '/api/chores/18/options/20')).toEqual([
      { label: 'Carbonara al limone' },
    ])
  })
})

describe('a new name', () => {
  // The next list has the new name, like after a reload.
  function answerAdd(routes, chore, added) {
    routes[`POST /api/chores/${chore.id}/options`] = () => {
      const chores = [{ ...chore, hasOptions: true, options: [...chore.options, added] }]
      routes['GET /api/chores'] = { body: { chores } }
      return { status: 201, body: { option: added } }
    }
  }

  it('in a kind goes under it, and is logged in the same tap', async () => {
    const { routes, fetchMock, user } = setUp()
    answerAdd(routes, dinner, option(60, 'Truffle pasta', { parentId: 1 }))

    await openSheet(user, dinner)
    await user.click(button('Pasta, open'))
    await user.click(button('Your own'))
    expect(screen.getByRole('searchbox', { name: 'What was it?' })).toHaveFocus()
    await user.keyboard(' Truffle pasta ')
    await user.click(button('Add “Truffle pasta” and log it'))

    await waitFor(() =>
      expect(changesOf(fetchMock)).toEqual([expect.objectContaining({ selectedOptionId: 60 })]),
    )
    expect(logsOf(fetchMock, dinner)).toHaveLength(1)
    expect(addsOf(fetchMock, dinner)).toEqual([{ label: 'Truffle pasta', parentId: 1 }])
  })

  it('that is typed is the only thing to log: no blue button that would lose it', async () => {
    const { user } = setUp()

    await openSheet(user, dinner)
    await user.click(button('Pasta, open'))
    await user.click(button('Your own'))
    expect(button('Done')).toBeInTheDocument()
    await user.keyboard('Truffle pasta')

    expect(button('Add “Truffle pasta” and log it')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Done' })).not.toBeInTheDocument()

    await user.clear(screen.getByRole('searchbox'))
    expect(button('Done')).toBeInTheDocument()
  })

  it('on the first screen leaves the kind to the API', async () => {
    const { routes, fetchMock, user } = setUp()
    answerAdd(routes, dinner, option(60, 'Salmon', { parentId: 8 }))

    await openSheet(user, dinner)
    await user.click(button('More'))
    await user.click(button('Your own'))
    await user.keyboard('Salmon{Enter}')

    await waitFor(() => expect(logsOf(fetchMock, dinner)).toHaveLength(1))
    expect(addsOf(fetchMock, dinner)).toEqual([{ label: 'Salmon' }])
  })

  it('that is on the list already is found in every kind, and not added again', async () => {
    const { fetchMock, user } = setUp()

    await openSheet(user, dinner)
    await user.click(button('Fish, open'))
    await user.click(button('Your own'))
    await user.keyboard('pi')

    expect(await findMessage('status', '2 found.')).toBeInTheDocument()
    expect(button('Pizza, 6 pts, open')).toBeInTheDocument()
    // Like two names: Enter picks none of them.
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.clear(screen.getByRole('searchbox'))
    await user.keyboard(' CARBONARA ')
    expect(screen.queryByRole('button', { name: /^Add/ })).not.toBeInTheDocument()
    await user.keyboard('{Enter}')

    await waitFor(() =>
      expect(changesOf(fetchMock)).toEqual([expect.objectContaining({ selectedOptionId: 20 })]),
    )
    expect(logsOf(fetchMock, dinner)).toHaveLength(1)
    expect(addsOf(fetchMock, dinner)).toEqual([])
  })

  it('shows the error in the sheet, and is found when only the answer got lost', async () => {
    const { routes, fetchMock, user } = setUp()
    routes['POST /api/chores/18/options'] = () => {
      const options = [...dinner.options, option(60, 'Ramen', { parentId: 4 })]
      routes['GET /api/chores'] = { body: { chores: [{ ...dinner, options }] } }
      throw new TypeError('Failed to fetch')
    }

    const sheet = await openSheet(user, dinner)
    await user.click(button('Soup and noodles, open'))
    await user.click(button('Ramen'))

    const message = await findMessage('alert', "Can't reach ChoreLog.")
    expect(sheet).toContainElement(message)
    expect(changesOf(fetchMock)).toEqual([])
    await user.click(await screen.findByRole('button', { name: 'Ramen' }))
    await waitFor(() =>
      expect(changesOf(fetchMock)).toEqual([expect.objectContaining({ selectedOptionId: 60 })]),
    )
    expect(logsOf(fetchMock, dinner)).toHaveLength(1)
    expect(addsOf(fetchMock, dinner)).toHaveLength(1)
  })

  it('that fails after the sheet was closed says so at the top', async () => {
    const { routes, fetchMock, user } = setUp()
    let answer
    routes['POST /api/chores/18/options'] = () => new Promise((resolve) => (answer = resolve))
    await openSheet(user, dinner)
    await user.click(button('Soup and noodles, open'))
    await user.click(button('Ramen'))
    await user.click(button('Close'))

    await act(async () => answer({ status: 503, body: { error: 'The database is down.' } }))

    expect(
      await findMessage('alert', 'Could not add Ramen. The database is down.'),
    ).toBeInTheDocument()
    // The kind is logged, without the name.
    expect(logsOf(fetchMock, dinner)).toHaveLength(1)
    expect(changesOf(fetchMock)).toEqual([])
  })
})

describe('a chore with one level', () => {
  it('Gym time has ideas the first time, and a tap adds and logs one', async () => {
    const { routes, fetchMock, user } = setUp({ chores: [gym] })
    routes['POST /api/chores/11/options'] = {
      status: 201,
      body: { option: option(70, 'Legs', { points: 5 }) },
    }

    await openMore(user, gym)
    expect(screen.getByText('5 pts. Pick one.', { selector: 'p' })).toBeInTheDocument()
    expect(shownNames()).toEqual(['Push', 'Pull', 'Legs', 'Full body', 'Cardio', 'Your own'])
    await user.click(button('Legs'))

    await waitFor(() =>
      expect(logsOf(fetchMock, gym)).toEqual([{ quantity: 1, selectedOptionId: 70 }]),
    )
    expect(addsOf(fetchMock, gym)).toEqual([{ label: 'Legs' }])
  })

  it('its names are on top later, and the other ideas under them', async () => {
    const later = {
      ...gym,
      hasOptions: true,
      membersAddOptions: true,
      options: [option(70, 'Legs', { points: 5 })],
    }
    const { user } = setUp({ chores: [later] })

    await openSheet(user, later)

    expect(shownNames()).toEqual(['Legs', 'Push', 'Pull', 'Full body', 'Cardio', 'Your own'])
    expect(screen.queryByRole('button', { name: 'More' })).not.toBeInTheDocument()
  })

  it('a chore with no ideas has only the fields, with its points on "Log it"', async () => {
    const { fetchMock, user } = setUp({ chores: [vacuum] })

    const sheet = await openMore(user, vacuum)
    expect(within(sheet).queryByRole('heading', { name: 'What was it?' })).not.toBeInTheDocument()
    expect(within(sheet).queryByRole('button', { name: 'Your own' })).not.toBeInTheDocument()
    expect(within(sheet).queryByText(/Pick one/)).not.toBeInTheDocument()
    await user.click(button('One more'))
    await user.click(button(/^Log it, \+8\spts$/))

    await waitFor(() => expect(logsOf(fetchMock, vacuum)).toEqual([{ quantity: 2 }]))
  })

  it('gets its first name from an admin, with the pencil', async () => {
    const { routes, fetchMock, user } = setUp({ user: admin, chores: [vacuum] })
    const upstairs = option(70, 'Upstairs', { points: 4 })
    routes['POST /api/chores/13/options'] = () => {
      const chore = { ...vacuum, hasOptions: true, membersAddOptions: true, options: [upstairs] }
      routes['GET /api/chores'] = { body: { chores: [chore] } }
      return { status: 201, body: { option: upstairs } }
    }

    const sheet = await openMore(user, vacuum)
    expect(within(sheet).queryByRole('button', { name: 'Your own' })).not.toBeInTheDocument()
    await user.click(button('Edit list'))
    await user.click(button('Your own'))
    await user.keyboard('Upstairs')
    await user.click(button('Add “Upstairs”'))

    await findMessage('status', 'Added Upstairs.')
    expect(addsOf(fetchMock, vacuum)).toEqual([{ label: 'Upstairs' }])
    expect(logsOf(fetchMock, vacuum)).toEqual([])
    expect(await screen.findByRole('button', { name: 'Edit Upstairs' })).toBeInTheDocument()
    await user.click(button('Stop editing'))
    expect(button('Upstairs')).toBeInTheDocument()
  })

  it('is logged after the pencil, also with a new name still in its field', async () => {
    const { fetchMock, user } = setUp({ user: admin, chores: [vacuum] })

    await openMore(user, vacuum)
    await user.click(button('Edit list'))
    await user.click(button('Your own'))
    await user.keyboard('Upstairs')
    await user.click(button('Stop editing'))
    await user.click(button(/^Log it, \+4\spts$/))

    await waitFor(() => expect(logsOf(fetchMock, vacuum)).toEqual([{ quantity: 1 }]))
    expect(addsOf(fetchMock, vacuum)).toEqual([])
  })

  it('a list that is still empty asks everyone for its first name', async () => {
    const empty = { ...vacuum, hasOptions: true, membersAddOptions: true }
    const { user } = setUp({ chores: [empty] })

    const sheet = await openSheet(user, empty)

    expect(within(sheet).getByRole('heading', { name: 'What was it?' })).toBeInTheDocument()
    expect(shownNames()).toEqual(['Your own'])
  })

  it('a fixed list needs a pick, and shows the points on each name when they differ', async () => {
    const { user } = setUp({ chores: [cats] })

    const sheet = await openSheet(user, cats)

    expect(shownNames()).toEqual(['Wet food, 1 pt', 'Dry food, 3 pts'])
    expect(within(sheet).getByText('Pick one.', { selector: 'p' })).toBeInTheDocument()
    expect(within(sheet).queryByRole('button', { name: /log it/i })).not.toBeInTheDocument()
  })
})

describe('the fields', () => {
  const fold = /^(Another day, amount or note|For yesterday|2×, for yesterday, with a note)$/

  it('close to one line in a kind that says what they hold, so its dishes show', async () => {
    const { user } = setUp()
    const sheet = await openSheet(user, dinner)
    await user.click(button('Another day, amount or note'))
    await user.click(within(sheet).getByRole('radio', { name: 'Yesterday' }))

    await user.click(button('Pasta, open'))

    expect(button(fold)).toHaveTextContent('For yesterday')
    expect(button(fold)).toHaveAttribute('aria-expanded', 'false')
    expect(within(sheet).getByLabelText('Note')).not.toBeVisible()

    await user.click(button('For yesterday'))
    await user.click(button('One more'))
    await user.type(within(sheet).getByLabelText('Note'), 'With salad')
    await user.click(button('Another day, amount or note'))
    expect(button(fold)).toHaveTextContent('2×, for yesterday, with a note')
  })

  it('Enter in the note logs what the blue button logs', async () => {
    const { fetchMock, user } = setUp({ chores: [vacuum] })
    const sheet = await openMore(user, vacuum)

    await user.type(within(sheet).getByLabelText('Note'), 'Upstairs{Enter}')

    expect(await findMessage('status', 'Logged Vacuum')).toBeInTheDocument()
    expect(logsOf(fetchMock, vacuum)).toEqual([{ quantity: 1, note: 'Upstairs' }])
  })

  it('Enter in the note logs nothing while a pick is the next step, and goes to the names', async () => {
    const { fetchMock, user } = setUp()
    const sheet = await openSheet(user, dinner)
    await user.click(button('Another day, amount or note'))

    await user.type(within(sheet).getByLabelText('Note'), 'With salad{Enter}')

    expect(logsOf(fetchMock, dinner)).toHaveLength(0)
    expect(button('Pasta, open')).toHaveFocus()
  })

  it('the error of an empty note goes when the person types', async () => {
    const { user } = setUp({ chores: [{ ...vacuum, requiresNote: true }] })
    const sheet = await openSheet(user, vacuum)
    const note = within(sheet).getByLabelText('Note (needed)')
    await user.type(note, '{Enter}')
    expect(await findMessage('alert', 'This chore needs a note.')).toBeInTheDocument()

    await user.type(note, 'U')

    expect(screen.queryByText('This chore needs a note.')).not.toBeInTheDocument()
    expect(note).not.toHaveAttribute('aria-invalid', 'true')
  })
})

describe('your log of earlier today', () => {
  const at = (hour) => `2026-12-18T${hour}:16:00.000Z`
  // 18:16 in Oslo, by Alp.
  const doneToday = {
    lastLoggedAt: at(17),
    lastLoggedBy: { id: 1, username: 'Alp' },
    peopleToday: [{ id: 1, username: 'Alp', times: 1 }],
    myLogsToday: [{ id: 77, quantity: 1, doneAt: at(17), option: null }],
  }

  // Only the clock and the timer that sees midnight are fake. It is 20:16 in Oslo.
  beforeEach(() =>
    vi.useFakeTimers({
      now: new Date(at(19)),
      toFake: ['Date', 'setInterval', 'clearInterval'],
    }),
  )

  it('is in the sheet with its time, and Undo takes it back in one tap', async () => {
    const { routes, fetchMock, user } = setUp({ chores: [{ ...vacuum, ...doneToday }] })
    routes['DELETE /api/logs/77'] = { body: { message: 'Log deleted.' } }

    const sheet = await openMore(user, vacuum)
    expect(within(sheet).getByText(/^You logged it at (18:16|6:16\sPM)$/)).toBeInTheDocument()
    routes['GET /api/chores'] = { body: { chores: [vacuum] } }
    await user.click(within(sheet).getByRole('button', { name: 'Undo Vacuum' }))

    expect(await findMessage('status', 'Removed Vacuum')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/logs/77')).toHaveLength(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(button('More for Vacuum')).toHaveFocus()
    await user.click(button('More for Vacuum'))
    expect(screen.queryByText(/^You logged/)).not.toBeInTheDocument()
  })

  it('has a line for each one, and each Undo takes back its own', async () => {
    const [log] = doneToday.myLogsToday
    const myLogsToday = [log, { ...log, id: 76, doneAt: at(14) }]
    const { routes, fetchMock, user } = setUp({
      chores: [{ ...vacuum, ...doneToday, myLogsToday }],
    })
    routes['DELETE /api/logs/76'] = { body: { message: 'Log deleted.' } }

    const sheet = await openMore(user, vacuum)
    const [newest, first] = within(sheet).getAllByRole('button', { name: 'Undo Vacuum' })
    expect(newest).toHaveAccessibleDescription(/^You logged it at (18:16|6:16\sPM)$/)
    expect(first).toHaveAccessibleDescription(/^You logged it at (15:16|3:16\sPM)$/)
    await user.click(first)

    expect(await findMessage('status', 'Removed Vacuum')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/logs/76')).toHaveLength(1)
  })

  it('has the name and the amount', async () => {
    const [log] = doneToday.myLogsToday
    const myLogsToday = [{ ...log, quantity: 2, option: { label: 'Carbonara' } }]
    const { routes, user } = setUp({ chores: [{ ...dinner, ...doneToday, myLogsToday }] })
    routes['DELETE /api/logs/77'] = { body: { message: 'Log deleted.' } }

    await openSheet(user, dinner)
    expect(screen.getByText(/^You logged Carbonara 2× at/)).toBeInTheDocument()
    await user.click(button('Undo Make dinner'))

    // 2 × 2 points at medium priority.
    expect(
      await findMessage('status', 'Removed Make dinner: Carbonara, -8 pts'),
    ).toBeInTheDocument()
  })

  it('has the logs of the others over it: what it was and when, at most two, and how many more', async () => {
    const log = (id, username, label, hour) => ({
      id,
      username,
      quantity: 1,
      doneAt: at(hour),
      option: { label },
    })
    const mia = log(81, 'Mia', 'Bolognese', 18)
    const sam = log(80, 'Sam', 'Frozen pizza', 17)
    const { user } = setUp({
      chores: [
        { ...dinner, ...doneToday, othersToday: [mia, sam] },
        { ...vacuum, othersToday: [mia, sam, log(79, 'Mia', 'x', 16), log(78, 'Mia', 'x', 15)] },
      ],
    })

    await openSheet(user, dinner)
    const lines = screen.getAllByText(/ logged .+ at /).map((line) => line.textContent)
    expect(lines).toEqual([
      expect.stringMatching(/^Mia logged Bolognese at (19:16|7:16\sPM)$/),
      expect.stringMatching(/^Sam logged Frozen pizza at (18:16|6:16\sPM)$/),
      expect.stringMatching(/^You logged it at/),
    ])
    expect(screen.queryByText(/more today/)).not.toBeInTheDocument()
    await user.click(button('Close'))

    await openMore(user, vacuum)
    expect(screen.getByText('And 2 more today.')).toBeInTheDocument()
    await user.click(button('Close'))

    // 00:16, with the list of the evening before.
    act(() => void vi.advanceTimersByTime(4 * 60 * 60 * 1000))
    await openSheet(user, dinner)
    expect(screen.queryByText(/^Mia logged/)).not.toBeInTheDocument()
  })

  it('is not there for a log of someone else, or for your own after midnight', async () => {
    const byMia = { ...doneToday, lastLoggedBy: { id: 2, username: 'Mia' }, myLogsToday: [] }
    const { user } = setUp({
      chores: [
        { ...vacuum, ...byMia },
        { ...gym, ...doneToday },
      ],
    })
    await openMore(user, vacuum)
    expect(screen.queryByText(/^You logged/)).not.toBeInTheDocument()
    await user.click(button('Close'))

    // 00:16, with the list of the evening before.
    act(() => void vi.advanceTimersByTime(4 * 60 * 60 * 1000))
    await openMore(user, gym)
    expect(screen.queryByText(/^You logged/)).not.toBeInTheDocument()
  })

  it('says so when it is gone already, and loads the list again', async () => {
    const { routes, fetchMock, user } = setUp({ chores: [{ ...vacuum, ...doneToday }] })
    routes['DELETE /api/logs/77'] = {
      status: 404,
      body: { error: 'This log is gone already.' },
    }

    await openMore(user, vacuum)
    await user.click(button('Undo Vacuum'))

    expect(await findMessage('status', 'This log is gone already.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'GET', '/api/chores')).toHaveLength(2)
  })

  it('shows the error in the sheet when Undo fails, and can be tried again', async () => {
    const { routes, user } = setUp({ chores: [{ ...vacuum, ...doneToday }] })
    routes['DELETE /api/logs/77'] = { status: 503, body: { error: 'Try again later.' } }

    const sheet = await openMore(user, vacuum)
    await user.click(button('Undo Vacuum'))

    expect(await within(sheet).findByText('Try again later.')).toBeInTheDocument()
    routes['DELETE /api/logs/77'] = { body: { message: 'Log deleted.' } }
    await user.click(button('Undo Vacuum'))
    expect(await findMessage('status', 'Removed Vacuum')).toBeInTheDocument()
  })
})

describe('changing a name', () => {
  async function openName(user, kindName, name) {
    await openSheet(user, dinner)
    if (kindName === 'Other') {
      await user.click(button('More'))
    }
    await user.click(button(new RegExp(`^${kindName},.*open$`)))
    await user.click(button('Edit list'))
    await user.click(button(`Edit ${name}`))
    return screen.getByRole('dialog', { name })
  }
  const pathOf = (id) => `/api/chores/18/options/${id}`

  it('a kind opens its dishes in edit mode too, and edit mode stays on the way back', async () => {
    const { fetchMock, user } = setUp({ user: admin })
    await openSheet(user, dinner)
    await user.click(button('Edit list'))
    expect(
      screen.getByText('Open a kind to change its dishes.', { selector: 'p' }),
    ).toBeInTheDocument()

    await user.click(button('Pasta, open'))
    expect(button('Edit Carbonara')).toBeInTheDocument()
    await user.click(button('Back'))

    expect(button('Stop editing')).toBeInTheDocument()
    // A kind that logs with one tap has nothing under it to open.
    expect(button('Edit Takeaway')).toBeInTheDocument()
    expect(logsOf(fetchMock, dinner)).toEqual([])
  })

  it('a member has no pencil', async () => {
    const { user } = setUp()
    const sheet = await openSheet(user, dinner)

    expect(within(sheet).queryByRole('button', { name: 'Edit list' })).not.toBeInTheDocument()
  })

  it('an admin fixes the name and the kind, and the sheet under it stays', async () => {
    const { routes, fetchMock, user } = setUp({ user: admin })
    routes[`PATCH ${pathOf(40)}`] = { body: { option: {} } }

    const small = await openName(user, 'Other', 'Butter chiken')
    const name = within(small).getByLabelText('Name')
    await user.clear(name)
    await user.type(name, 'Butter chicken')
    await user.selectOptions(within(small).getByLabelText('Kind'), 'Curry and stew')
    await user.click(within(small).getByRole('button', { name: 'Save' }))

    const message = await findMessage('status', 'Moved Butter chicken to Curry and stew.')
    expect(screen.getByRole('dialog', { name: 'Other' })).toContainElement(message)
    // The part that scrolls fades out at its top, and would hide the message.
    expect(message.closest('.sheet-body')).toBeNull()
    expect(sentBodies(fetchMock, 'PATCH', pathOf(40))).toEqual([
      { label: 'Butter chicken', parentId: 5, points: null },
    ])
  })

  it('sets the points of a dish, and an empty field follows its kind', async () => {
    const { routes, fetchMock, user } = setUp({ user: admin })
    routes[`PATCH ${pathOf(20)}`] = { body: { option: {} } }
    routes[`PATCH ${pathOf(22)}`] = { body: { option: {} } }

    let small = await openName(user, 'Pasta', 'Carbonara')
    const points = within(small).getByLabelText('Points')
    expect(points).toHaveValue('')
    expect(points).toHaveAccessibleDescription(/^Empty: the same as Pasta\./)
    expect(within(small).getByText('Each log gives 2 × 2 (priority) = 4 pts.')).toBeInTheDocument()
    await user.type(points, '3')
    expect(within(small).getByText('Each log gives 3 × 2 (priority) = 6 pts.')).toBeInTheDocument()
    await user.click(within(small).getByRole('button', { name: 'Save' }))
    await findMessage('status', 'Saved Carbonara.')

    await user.click(button('Edit Lobster pasta'))
    small = screen.getByRole('dialog', { name: 'Lobster pasta' })
    expect(within(small).getByLabelText('Points')).toHaveValue('6')
    await user.clear(within(small).getByLabelText('Points'))
    await user.click(within(small).getByRole('button', { name: 'Save' }))
    await findMessage('status', 'Saved Lobster pasta.')

    expect(sentBodies(fetchMock, 'PATCH', pathOf(20))).toEqual([{ points: 3 }])
    expect(sentBodies(fetchMock, 'PATCH', pathOf(22))).toEqual([{ points: null }])
  })

  it('refuses a name of another one, an empty name and wrong points, before the API', async () => {
    const { fetchMock, user } = setUp({ user: admin })

    const small = await openName(user, 'Pasta', 'Carbonara')
    const name = within(small).getByLabelText('Name')
    const save = within(small).getByRole('button', { name: 'Save' })
    const tries = [
      [' bolognese ', '"bolognese" is on the list already.'],
      ['Old pasta', '"Old pasta" was removed from this list. Add it again to get it back.'],
      ['  ', 'Each one on the list needs a name.'],
    ]
    for (const [text, message] of tries) {
      await user.clear(name)
      await user.type(name, text)
      await user.click(save)
      expect(await findMessage('alert', message)).toBeInTheDocument()
      expect(name).toBeInvalid()
    }
    await user.clear(name)
    await user.type(name, 'Carbonara')
    await user.type(within(small).getByLabelText('Points'), '101')
    await user.click(save)

    expect(within(small).getByLabelText('Points')).toBeInvalid()
    expect(sentBodies(fetchMock, 'PATCH', pathOf(20))).toEqual([])
  })

  it('without a change, Save only closes the small sheet', async () => {
    const { fetchMock, user } = setUp({ user: admin })

    const small = await openName(user, 'Pasta', 'Carbonara')
    await user.click(within(small).getByRole('button', { name: 'Save' }))

    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(button('Edit Carbonara')).toHaveFocus()
    expect(sentBodies(fetchMock, 'PATCH', pathOf(20))).toEqual([])
  })

  it('removes a name only after a second tap, and Cancel goes back to the button', async () => {
    const { routes, fetchMock, user } = setUp({ user: admin })
    routes[`DELETE ${pathOf(20)}`] = () => {
      const options = dinner.options.filter((item) => item.id !== 20)
      routes['GET /api/chores'] = { body: { chores: [{ ...dinner, options }] } }
      return { body: { message: 'gone' } }
    }

    const small = await openName(user, 'Pasta', 'Carbonara')
    await user.click(within(small).getByRole('button', { name: 'Remove Carbonara' }))
    expect(within(small).getByText(/Past logs keep their points\.$/)).toHaveFocus()
    await user.click(within(small).getByRole('button', { name: 'Cancel' }))
    expect(button('Remove Carbonara')).toHaveFocus()
    await user.click(button('Remove Carbonara'))
    await user.click(within(small).getByRole('button', { name: 'Remove' }))

    expect(await findMessage('status', 'Removed Carbonara.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', pathOf(20))).toHaveLength(1)
    expect(button('Edit Bolognese')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Carbonara' })).not.toBeInTheDocument()
    // Its button is gone with the next list: the focus is on one that stays.
    expect(button('Stop editing')).toHaveFocus()
  })

  it('a kind says where its dishes go, Other stays, and an admin adds a kind', async () => {
    const { routes, fetchMock, user } = setUp({ user: admin })
    const barbecue = option(80, 'Barbecue')
    routes['POST /api/chores/18/options'] = { status: 201, body: { option: barbecue } }

    await openSheet(user, dinner)
    await user.click(button('Edit list'))
    await user.click(button('Pasta, open'))
    await user.click(button('Change “Pasta”'))
    const pasta = screen.getAllByRole('dialog', { name: 'Pasta' }).at(-1)
    expect(within(pasta).queryByLabelText('Kind')).not.toBeInTheDocument()
    await user.click(within(pasta).getByRole('button', { name: 'Remove Pasta' }))
    expect(within(pasta).getByText(/The names under it go to Other\./)).toBeInTheDocument()
    await user.click(within(pasta).getByRole('button', { name: 'Close' }))

    // The pencil shows the ones under "More" too.
    await user.click(button('Back'))
    await user.click(button('Other, open'))
    await user.click(button('Change “Other”'))
    const other = screen.getAllByRole('dialog', { name: 'Other' }).at(-1)
    expect(within(other).queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument()
    await user.click(within(other).getByRole('button', { name: 'Close' }))
    await user.click(button('Back'))

    await user.click(button('New kind'))
    await user.keyboard('Barbecue')
    await user.click(button('Add “Barbecue”'))
    expect(await findMessage('status', 'Added Barbecue.')).toBeInTheDocument()
    expect(addsOf(fetchMock, dinner)).toEqual([{ label: 'Barbecue', parentId: null }])
    expect(logsOf(fetchMock, dinner)).toEqual([])
  })

  it('shows the error of a failed save in the small sheet, with the text in it', async () => {
    const { routes, user } = setUp({ user: admin })
    routes[`PATCH ${pathOf(20)}`] = { status: 503, body: { error: 'The database is down.' } }

    const small = await openName(user, 'Pasta', 'Carbonara')
    await user.type(within(small).getByLabelText('Name'), ' al limone')
    await user.click(within(small).getByRole('button', { name: 'Save' }))

    expect(small).toContainElement(await findMessage('alert', 'The database is down.'))
    expect(within(small).getByLabelText('Name')).toHaveValue('Carbonara al limone')
  })

  it("the phone's Back closes only the small sheet, and asks when text was typed", async () => {
    const { user } = setUp({ user: admin })
    const small = await openName(user, 'Pasta', 'Carbonara')
    await stepsInHistory(3)
    await user.type(within(small).getByLabelText('Name'), '!')

    await goBack()
    expect(screen.getAllByText('Throw away what you typed?')).toHaveLength(1)
    await user.click(button('Throw away'))

    expect(screen.getByRole('dialog', { name: 'Pasta' })).toBeInTheDocument()
    await stepsInHistory(2)
  })

  it('can stop editing after the only name is removed', async () => {
    const { routes, user } = setUp({ user: admin })
    await openName(user, 'Pizza', 'Frozen pizza')
    routes[`DELETE ${pathOf(30)}`] = () => {
      const left = dinner.options.filter((item) => item.id !== 30)
      routes['GET /api/chores'] = { body: { chores: [{ ...dinner, options: left }] } }
      return { body: { message: 'Deleted.' } }
    }

    await user.click(button('Remove Frozen pizza'))
    await user.click(button('Remove'))
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Edit Frozen pizza' })).not.toBeInTheDocument(),
    )

    await user.click(button('Stop editing'))
    expect(button('Your own').closest('[inert]')).toBeNull()
  })

  it('without its only name, a chore logs with one tap again', async () => {
    const wrong = option(70, 'Vaccum', { points: 4 })
    const chore = { ...vacuum, hasOptions: true, membersAddOptions: true, options: [wrong] }
    const { routes, fetchMock, user } = setUp({ user: admin, chores: [chore] })
    routes['DELETE /api/chores/13/options/70'] = () => {
      routes['GET /api/chores'] = { body: { chores: [vacuum] } }
      return { body: { message: 'Deleted.' } }
    }
    await openSheet(user, vacuum)
    await user.click(button('Edit list'))
    await user.click(button('Edit Vaccum'))

    await user.click(button('Remove Vaccum'))
    await user.click(button('Remove'))
    await findMessage('status', 'Removed Vaccum.')
    await user.click(button('Close'))
    await user.click(await screen.findByRole('button', { name: 'More for Vacuum' }))
    await user.click(button('Close'))
    await user.click(button('Log Vacuum'))

    expect(await findMessage('status', 'Logged Vacuum')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(logsOf(fetchMock, vacuum)).toEqual([{}])
  })

  it('on a fixed list, a new name opens its small sheet, because it needs its own points', async () => {
    const { routes, fetchMock, user } = setUp({ user: admin, chores: [cats] })
    const added = option(77, 'Treats', { points: 0, followsPoints: false })
    routes[`POST /api/chores/${cats.id}/options`] = { status: 201, body: { option: added } }
    await openSheet(user, cats)
    await user.click(button('Edit list'))
    await user.click(button('Your own'))
    await user.type(screen.getByRole('searchbox', { name: 'What was it?' }), 'Treats')

    await user.click(button('Add “Treats”'))

    const small = await screen.findByRole('dialog', { name: 'Treats' })
    expect(within(small).getByLabelText('Points')).toHaveValue('0')
    expect(logsOf(fetchMock, cats)).toEqual([])
  })

  it('on a fixed list, an admin adds names, each needs points, and the last one stays', async () => {
    const one = { ...cats, options: [cats.options[0]] }
    const { user } = setUp({ user: admin, chores: [one] })

    await openSheet(user, one)
    expect(screen.queryByRole('button', { name: 'Your own' })).not.toBeInTheDocument()
    await user.click(button('Edit list'))
    expect(button('Your own')).toBeInTheDocument()
    await user.click(button('Edit Wet food'))
    const small = screen.getByRole('dialog', { name: 'Wet food' })
    expect(within(small).getByRole('button', { name: 'Remove Wet food' })).toBeDisabled()
    await user.clear(within(small).getByLabelText('Points'))
    await user.click(within(small).getByRole('button', { name: 'Save' }))

    expect(within(small).getByLabelText('Points')).toBeInvalid()
  })
})
