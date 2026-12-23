// The Stats page through the whole app with a fake API: the logs by day, the
// choice of a person, "Show more", edit mode with Remove, and the way to How often.

import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { saveToken } from '../api/request'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

const HOUR_MS = 60 * 60 * 1000
const DAY_HOURS = 24
const PAGE = '/api/completions/page'
const mia = { id: 2, username: 'Mia', role: 'owner' }
const alp = { id: 1, username: 'Alp', role: 'member' }

function makeLog(id, user, createdHoursAgo, changes = {}) {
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
    ...changes,
  }
}

function setUp({
  user = alpInFlat,
  logs = [],
  next = null,
  path = '/stats',
  routes: extra = {},
} = {}) {
  saveToken('tok')
  const group = { ...alpInFlat.group, inviteCode: null, members: [alp, mia] }
  const routes = {
    'GET /api/auth/me': { body: { user } },
    'GET /api/group': { body: { group } },
    [`GET ${PAGE}`]: { body: { completions: logs, next } },
    ...extra,
  }
  const fetchMock = mockApi(routes)
  renderApp(path)
  return { routes, fetchMock, user: userEvent.setup() }
}

function rowTexts() {
  return screen.getAllByRole('listitem').map((row) => row.textContent)
}

describe('the list', () => {
  it("groups the logs by the household's day, with all that was logged", async () => {
    const dinner = {
      task: { id: 18, name: 'Make dinner' },
      option: { id: 41, label: 'Tacos' },
      quantity: 2,
      pointsEarned: 8,
      comment: 'With salsa',
      // 00:30 on Wednesday 4 March 2026 in Oslo.
      completedAt: '2026-03-03T23:30:00.000Z',
    }
    const gym = {
      task: { id: 19, name: 'Gym' },
      // Typed in too long ago for a Remove button.
      createdAt: '2026-03-03T22:30:00.000Z',
      pointsEarned: 0,
      // 23:30 on Tuesday 3 March in Oslo.
      completedAt: '2026-03-03T22:30:00.000Z',
    }
    setUp({ logs: [makeLog(2, mia, 50, dinner), makeLog(1, alp, 50, gym)] })

    const days = await screen.findAllByRole('heading', { level: 2 })
    // The order of the parts follows the device's language.
    expect(days.map((day) => day.textContent)).toEqual([
      expect.stringMatching(/^(?=.*Wednesday)(?=.*4)(?=.*March)/),
      expect.stringMatching(/^(?=.*Tuesday)(?=.*3)(?=.*March)/),
    ])
    const [first, second] = rowTexts()
    expect(first).toMatch(/^MMia Make dinner: Tacos ×2(00:30|12:30\sAM), \+8\sptsWith salsa$/)
    expect(second).toMatch(/^AAlp Gym(23:30|11:30\sPM)$/)
  })

  it('says so when nothing was logged, and links to the chores', async () => {
    setUp()

    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log a chore' })).toHaveAttribute('href', '/')
  })

  it('shows the log of a deleted account as "Deleted member", with its points', async () => {
    setUp({ logs: [makeLog(1, { id: 7, username: 'Deleted member' }, 30)] })

    const row = (await screen.findByText('Deleted member')).closest('li')
    expect(row).toHaveTextContent('Deleted member Dishes')
    expect(row).toHaveTextContent('+4 pts')
  })

  it('shows the error and loads again on "Try again"', async () => {
    const { routes, user } = setUp({
      routes: { [`GET ${PAGE}`]: { status: 503, body: { error: 'The database is down.' } } },
    })

    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()
    routes[`GET ${PAGE}`] = { body: { completions: [makeLog(1, mia, 30)], next: null } }
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(rowTexts()).toHaveLength(1))
  })
})

describe('the choice of a person', () => {
  const miaPage = {
    [`GET ${PAGE}?userId=2`]: { body: { completions: [makeLog(5, mia, 30)], next: null } },
  }

  it('offers everyone, you and the others, and one tap shows one person', async () => {
    const { user } = setUp({
      logs: [makeLog(6, alp, 30), makeLog(5, mia, 30)],
      routes: miaPage,
    })

    const group = within(await screen.findByRole('group', { name: 'Show logs of' }))
    // The mark over a name is only for the eye.
    const names = ['Everyone', 'You', 'Mia']
    expect(group.getAllByRole('radio')).toEqual(
      names.map((name) => group.getByRole('radio', { name })),
    )
    expect(group.getByRole('radio', { name: 'Everyone' })).toBeChecked()
    expect(rowTexts()).toHaveLength(2)

    await user.click(group.getByRole('radio', { name: 'Mia' }))

    await waitFor(() => expect(rowTexts()).toHaveLength(1))
    expect(group.getByRole('radio', { name: 'Mia' })).toBeChecked()
    expect(group.getByRole('radio', { name: 'Mia' })).toHaveFocus()
  })

  it('reads the person from the address', async () => {
    setUp({ path: '/stats?person=2', routes: miaPage })

    expect(await screen.findByRole('radio', { name: 'Mia' })).toBeChecked()
    expect(rowTexts()).toHaveLength(1)
  })

  it('keeps the buttons when the logs of one person do not load', async () => {
    const { user } = setUp({
      logs: [makeLog(6, alp, 1)],
      routes: { [`GET ${PAGE}?userId=2`]: { status: 503, body: { error: 'No database.' } } },
    })

    await user.click(await screen.findByRole('radio', { name: 'Mia' }))

    expect(await findMessage('alert', 'No database.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit list' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'Everyone' }))
    await waitFor(() => expect(rowTexts()).toHaveLength(1))
  })

  it('says whose list is empty, with the way to log only for yourself', async () => {
    const { user } = setUp({
      logs: [makeLog(6, alp, 30)],
      routes: {
        [`GET ${PAGE}?userId=1`]: { body: { completions: [], next: null } },
        [`GET ${PAGE}?userId=2`]: { body: { completions: [], next: null } },
      },
    })

    await user.click(await screen.findByRole('radio', { name: 'Mia' }))
    expect(await screen.findByText('Mia has no chores yet.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Log a chore' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'You' }))
    expect(await screen.findByText('You have no chores yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log a chore' })).toBeInTheDocument()
  })

  it('shows How often for the same person, and keeps them on the way back', async () => {
    const allStats = {
      period: 'all',
      since: null,
      until: null,
      timeZone: 'Europe/Oslo',
      previous: null,
      chores: [],
    }
    const { user } = setUp({
      routes: { ...miaPage, 'GET /api/stats?period=all': { body: allStats } },
    })
    await user.click(await screen.findByRole('radio', { name: 'Mia' }))

    await user.click(screen.getByRole('link', { name: 'How often' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'How often' })).toHaveFocus()
    expect(await screen.findByText('Mia has no chores yet.')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Back to Stats' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Stats' })).toHaveFocus()
    expect(await screen.findByRole('radio', { name: 'Mia' })).toBeChecked()
  })

  it('shows everyone for a person who is not in the household', async () => {
    setUp({
      path: '/stats?person=99',
      logs: [makeLog(6, alp, 30)],
      routes: { [`GET ${PAGE}?userId=99`]: { body: { completions: [], next: null } } },
    })

    expect(await screen.findByRole('radio', { name: 'Everyone' })).toBeChecked()
    expect(await screen.findByRole('listitem')).toHaveTextContent('Alp Dishes')
  })
})

describe('show more', () => {
  const NEXT = '2026-12-01T10:00:00.000Z_2'
  const NEXT_PAGE = `GET ${PAGE}?after=${NEXT}`

  it('adds the next page under the list, and moves the focus to its first log', async () => {
    const { user } = setUp({
      logs: [makeLog(3, alp, 30), makeLog(2, mia, 31)],
      next: NEXT,
      routes: {
        [NEXT_PAGE]: { body: { completions: [makeLog(1, mia, 80)], next: null } },
      },
    })

    await user.click(await screen.findByRole('button', { name: 'Show more' }))

    await waitFor(() => expect(rowTexts()).toHaveLength(3))
    expect(screen.getAllByRole('listitem')[2]).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
  })

  it('loads the list again when the app comes back, but not over an opened page', async () => {
    const { fetchMock, user } = setUp({
      logs: [makeLog(3, alp, 30), makeLog(2, mia, 31)],
      next: NEXT,
      routes: {
        [NEXT_PAGE]: { body: { completions: [makeLog(1, mia, 80)], next: null } },
      },
    })
    await screen.findByRole('button', { name: 'Show more' })
    const loads = () => sentBodies(fetchMock, 'GET', PAGE).length
    let now = Date.now()
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const comeBack = () => act(async () => void window.dispatchEvent(new Event('focus')))

    now += 6000
    await comeBack()
    expect(loads()).toBe(2)

    await user.click(screen.getByRole('button', { name: 'Show more' }))
    await waitFor(() => expect(rowTexts()).toHaveLength(3))
    now += 6000
    await comeBack()
    expect(loads()).toBe(2)
    expect(rowTexts()).toHaveLength(3)
  })

  it('keeps the list and says what went wrong when the next page fails', async () => {
    const { routes, user } = setUp({
      logs: [makeLog(3, alp, 30)],
      next: NEXT,
      routes: { [NEXT_PAGE]: { status: 503, body: { error: 'The database is down.' } } },
    })

    await user.click(await screen.findByRole('button', { name: 'Show more' }))
    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()
    expect(rowTexts()).toHaveLength(1)

    routes[NEXT_PAGE] = { body: { completions: [makeLog(1, mia, 80)], next: null } }
    await user.click(screen.getByRole('button', { name: 'Show more' }))
    await waitFor(() => expect(rowTexts()).toHaveLength(2))
  })

  it('leaves the error behind when the person picks someone else', async () => {
    const { user } = setUp({
      logs: [makeLog(3, alp, 30), makeLog(2, mia, 31)],
      next: NEXT,
      routes: {
        [NEXT_PAGE]: { status: 503, body: { error: 'The database is down.' } },
        [`GET ${PAGE}?userId=2`]: { body: { completions: [makeLog(2, mia, 31)], next: null } },
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Show more' }))
    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'Mia' }))

    await waitFor(() => expect(rowTexts()).toHaveLength(1))
    expect(screen.queryByText('The database is down.')).not.toBeInTheDocument()
  })
})

describe('edit mode', () => {
  // The names of the buttons in each row, newest log first.
  function rowButtons() {
    return screen
      .getAllByRole('listitem')
      .map((row) => within(row).queryByRole('button')?.getAttribute('aria-label') ?? null)
  }

  async function startEditing(user) {
    await user.click(await screen.findByRole('button', { name: 'Edit list' }))
  }

  it('shows no button in the rows before the pencil, and none after the crossed-out pencil', async () => {
    const { user } = setUp({ logs: [makeLog(1, alp, 1), makeLog(2, mia, 2)] })
    await screen.findAllByRole('listitem')
    expect(rowButtons()).toEqual([null, null])

    await startEditing(user)
    // The same words as on Chores.
    const done = screen.getByRole('button', { name: 'Stop editing' })
    expect(done).toHaveFocus()
    expect(await findMessage('status', 'Edit mode is on.')).toBeInTheDocument()
    // Nothing leaves its place.
    expect(screen.getByRole('link', { name: 'How often' })).toBeInTheDocument()
    expect(rowButtons()).toEqual([expect.stringMatching(/^Remove Dishes by Alp/), null])

    await user.click(done)
    expect(screen.getByRole('button', { name: 'Edit list' })).toHaveFocus()
    expect(screen.getByRole('link', { name: 'How often' })).toBeInTheDocument()
    expect(rowButtons()).toEqual([null, null])
  })

  it('keeps the room of the button in every row, so nothing moves', async () => {
    const { user } = setUp({ logs: [makeLog(1, alp, 1), makeLog(2, mia, 2)] })
    const rooms = () =>
      screen.getAllByRole('listitem').map((row) => row.querySelectorAll('.size-11').length)
    await screen.findByRole('button', { name: 'Edit list' })

    expect(rooms()).toEqual([1, 1])
    await startEditing(user)
    expect(rooms()).toEqual([1, 1])
  })

  it('has no pencil for a person who can remove none of the logs', async () => {
    setUp({ logs: [makeLog(1, mia, 1), makeLog(2, alp, 30 * DAY_HOURS + 1)] })

    await screen.findAllByRole('listitem')
    expect(screen.queryByRole('button', { name: 'Edit list' })).not.toBeInTheDocument()
  })

  it('lets a member remove only their own logs, up to 30 days', async () => {
    const { user } = setUp({
      logs: [
        makeLog(1, alp, 23),
        makeLog(2, mia, 23),
        makeLog(3, alp, 25),
        makeLog(4, alp, 30 * DAY_HOURS - 1),
        makeLog(5, alp, 30 * DAY_HOURS + 1),
      ],
    })
    await startEditing(user)

    const ownLog = expect.stringMatching(/^Remove Dishes by Alp/)
    expect(rowButtons()).toEqual([ownLog, null, ownLog, ownLog, null])
  })

  it('lets an admin remove the logs of everyone up to 30 days', async () => {
    const { user } = setUp({
      user: { ...alpInFlat, role: 'admin' },
      logs: [
        makeLog(1, mia, 1),
        makeLog(2, mia, 30 * DAY_HOURS - 1),
        makeLog(3, mia, 30 * DAY_HOURS + 1),
      ],
    })
    await startEditing(user)

    const miasLog = expect.stringMatching(/^Remove Dishes by Mia/)
    expect(rowButtons()).toEqual([miasLog, miasLog, null])
  })

  it('says to a member why some logs have no trash can, and nothing to an admin', async () => {
    const logs = [makeLog(1, mia, 1), makeLog(2, alp, 2)]
    const { user } = setUp({ logs })
    await startEditing(user)
    expect(screen.getByText('You can remove only your own logs.')).toBeInTheDocument()
    cleanup()

    setUp({ user: { ...alpInFlat, role: 'admin' }, logs })
    await startEditing(user)
    expect(screen.queryByText(/only your own logs/)).not.toBeInTheDocument()
  })

  it('has the pencil when your own log can come with "Show more", and says where it is', async () => {
    const next = '2026-12-01T10:00:00.000Z_2'
    const { user } = setUp({
      logs: [makeLog(3, mia, 2)],
      next,
      routes: {
        [`GET ${PAGE}?after=${next}`]: { body: { completions: [makeLog(1, alp, 80)], next: null } },
        [`GET ${PAGE}?userId=2`]: { body: { completions: [makeLog(3, mia, 2)], next } },
      },
    })

    await startEditing(user)
    expect(rowButtons()).toEqual([null])
    const hint = 'You can remove only your own logs. "Show more" has the older ones.'
    expect(screen.getByText(hint)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show more' }))
    await waitFor(() =>
      expect(rowButtons()).toEqual([null, expect.stringMatching(/^Remove Dishes by Alp/)]),
    )
    expect(screen.queryByText(hint)).not.toBeInTheDocument()

    // Among the logs of Mia none can be yours.
    await user.click(screen.getByRole('radio', { name: 'Mia' }))
    await waitFor(() => expect(rowTexts()).toHaveLength(1))
    expect(screen.queryByRole('button', { name: 'Stop editing' })).not.toBeInTheDocument()
  })

  it('keeps "Show more" when every log on the page is removed', async () => {
    const next = '2026-12-01T10:00:00.000Z_3'
    const { routes, user } = setUp({ logs: [makeLog(3, alp, 1)], next })
    routes['DELETE /api/completions/3'] = { body: { message: 'Completion deleted.' } }
    await startEditing(user)

    await user.click(screen.getByRole('button', { name: /^Remove Dishes by Alp/ }))
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(await findMessage('status', 'Removed Dishes')).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show more' })).toBeInTheDocument()
  })

  it('says which log each trash can removes, also of one chore on one day', async () => {
    const dinner = { task: { id: 18, name: 'Make dinner' }, pointsEarned: 1 }
    const { user } = setUp({
      logs: [
        makeLog(1, alp, 1, {
          ...dinner,
          option: { id: 41, label: 'Tacos' },
          quantity: 2,
          // 18:05 on Wednesday 4 March 2026 in Oslo.
          completedAt: '2026-03-04T17:05:00.000Z',
        }),
        // Only the day is known.
        makeLog(2, alp, 1, { ...dinner, completedAt: '2026-03-04T11:00:00.000Z' }),
      ],
    })
    await startEditing(user)

    const [first, second] = rowButtons()
    expect(first).toMatch(/^Remove Make dinner: Tacos ×2 by Alp, .*Wednesday.*, (18:05|6:05\sPM)$/)
    expect(second).toMatch(/^Remove Make dinner by Alp, .*Wednesday((?!\d:\d).)*$/)

    await user.click(screen.getByRole('button', { name: first }))
    expect(screen.getByText(/^Remove your "Make dinner: Tacos ×2" from/)).toHaveTextContent(
      /Wednesday.*, (18:05|6:05\sPM)\? You lose 1 pt\.$/,
    )
  })

  it('asks first, with the chore and the day, then removes the log and says so', async () => {
    // Typed in 5 days ago, for Wednesday 4 March 2026.
    const old = makeLog(3, alp, 5 * DAY_HOURS, { completedAt: '2026-03-04T11:00:00.000Z' })
    const { routes, fetchMock, user } = setUp({ logs: [old] })
    routes['DELETE /api/completions/3'] = { body: { message: 'Completion deleted.' } }
    await startEditing(user)

    await user.click(screen.getByRole('button', { name: /^Remove Dishes by Alp/ }))

    const question = screen.getByText(/^Remove your "Dishes" from/)
    expect(question).toHaveTextContent(
      /^Remove your "Dishes" from (?=.*Wednesday)(?=.*4)(?=.*March).*\? You lose 4 pts\.$/,
    )
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/3')).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(await findMessage('status', 'Removed Dishes')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/3')).toHaveLength(1)
  })

  it('asks first also for your own log of today, and moves the focus to the next log', async () => {
    const { routes, fetchMock, user } = setUp({ logs: [makeLog(2, alp, 1), makeLog(1, mia, 30)] })
    routes['DELETE /api/completions/2'] = { body: { message: 'Completion deleted.' } }
    await startEditing(user)

    await user.click(screen.getByRole('button', { name: /^Remove Dishes by Alp/ }))
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/2')).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(await findMessage('status', 'Removed Dishes')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/2')).toHaveLength(1)
    expect(rowTexts()).toHaveLength(1)
    expect(screen.getByRole('listitem')).toHaveFocus()
  })

  it('moves the focus to the heading after the only log is removed, and ends', async () => {
    const { routes, user } = setUp({ logs: [makeLog(1, alp, 1)] })
    routes['DELETE /api/completions/1'] = { body: { message: 'Completion deleted.' } }
    await startEditing(user)

    await user.click(screen.getByRole('button', { name: /^Remove Dishes by Alp/ }))
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Stats' })).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Stop editing' })).not.toBeInTheDocument()
  })

  it('keeps the log when a remove fails, with the error in its row, until "Cancel"', async () => {
    const { routes, user } = setUp({ logs: [makeLog(3, alp, 5), makeLog(1, mia, 30)] })
    routes['DELETE /api/completions/3'] = { status: 503, body: { error: 'The database is down.' } }
    await startEditing(user)
    await user.click(screen.getByRole('button', { name: /^Remove Dishes by Alp/ }))
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    const error = await findMessage('alert', 'The database is down.')
    expect(error.closest('li')).toBe(screen.getAllByRole('listitem')[0])
    expect(rowTexts()).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('The database is down.')).not.toBeInTheDocument()
  })

  it('closes an open question with the crossed-out pencil', async () => {
    const { user } = setUp({ logs: [makeLog(1, alp, 1)] })
    await startEditing(user)
    await user.click(screen.getByRole('button', { name: /^Remove Dishes by Alp/ }))
    expect(screen.getByText(/^Remove your "Dishes"/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Stop editing' }))
    expect(screen.queryByText(/^Remove your "Dishes"/)).not.toBeInTheDocument()

    await startEditing(user)
    expect(screen.queryByText(/^Remove your "Dishes"/)).not.toBeInTheDocument()
  })

  it('takes out a log that is gone already, and says so', async () => {
    const { routes, user } = setUp({ logs: [makeLog(2, alp, 1), makeLog(1, mia, 30)] })
    routes['DELETE /api/completions/2'] = {
      status: 404,
      body: { error: 'This log is gone already.' },
    }
    await startEditing(user)

    await user.click(screen.getByRole('button', { name: /^Remove Dishes by Alp/ }))
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(await findMessage('status', 'This log is gone already.')).toBeInTheDocument()
    expect(rowTexts()).toHaveLength(1)
  })

  it("lets an admin remove someone else's log only after a confirm", async () => {
    const yesterday = new Date(Date.now() - DAY_HOURS * HOUR_MS).toISOString()
    const { routes, fetchMock, user } = setUp({
      user: { ...alpInFlat, role: 'admin' },
      logs: [
        makeLog(1, alp, 1),
        makeLog(2, mia, 1, { completedAt: yesterday }),
        makeLog(3, mia, 31 * DAY_HOURS),
      ],
    })
    routes['DELETE /api/completions/2'] = { body: { message: 'Completion deleted.' } }
    await startEditing(user)

    const remove = screen.getByRole('button', { name: /^Remove Dishes by Mia/ })
    await user.click(remove)
    expect(
      screen.getByText(/^Remove Mia's "Dishes" from yesterday, .*\? They lose 4 pts\.$/),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(remove).toHaveFocus()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/2')).toEqual([])

    await user.click(remove)
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(await findMessage('status', 'Removed Dishes')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'DELETE', '/api/completions/2')).toHaveLength(1)
    expect(rowTexts()).toHaveLength(2)
    expect(screen.getAllByRole('listitem')[1]).toHaveFocus()
  })
})
