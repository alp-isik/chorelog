// Another admin changes the rooms, or moves a chore, while this phone shows the old list. A log that
// the API then refuses is never lost without a word. Through the whole app with a fake API.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'
import { flatHome } from '../test/homes'

const garden = { id: 8, name: 'Garden', kind: null, floorId: null, inWholeHome: true }
const homeWithGarden = { ...flatHome, rooms: [...flatHome.rooms, garden] }
const GONE = 'That room is not in this home any more.'
const MOVED = 'This chore is not done in "Garden".'

const makeChore = (id, name, fields) => ({
  id,
  name,
  basePoints: 2,
  priority: 'low',
  hasOptions: false,
  membersAddOptions: false,
  requiresNote: false,
  category: null,
  options: [],
  roomScope: 'none',
  roomKind: null,
  roomId: null,
  roomPoints: null,
  lastByRoom: [],
  ...fields,
})
const weed = makeChore(10, 'Weed', { roomScope: 'room', roomId: 8 })
const water = makeChore(11, 'Water', { roomScope: 'room', roomId: 8 })
const inKitchen = { roomScope: 'kind', roomKind: 'kitchen', roomId: null }

async function openGarden(chores = [weed, water]) {
  markLogin()
  const routes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/chores': { body: { chores } },
    'GET /api/rooms': { body: homeWithGarden },
  }
  const fetchMock = mockApi(routes)
  renderApp('/')
  const user = userEvent.setup()
  await user.click(await screen.findByRole('radio', { name: 'Garden' }))
  return { routes, fetchMock, user }
}

const refuse = (error) => ({ status: 409, body: { error } })
const alerts = (text) =>
  screen.getAllByRole('alert').filter(({ textContent }) => textContent.includes(text))
const chores = () => screen.getByRole('heading', { level: 1, name: 'Chores' })

describe('one tap', () => {
  it('says at the top why it was refused when the room is gone, and the focus moves on', async () => {
    const { routes, user } = await openGarden()
    routes['GET /api/rooms'] = { body: flatHome }
    routes['POST /api/chores/10/logs'] = refuse(GONE)
    await user.click(screen.getByRole('button', { name: 'Log Weed' }))

    await waitFor(() => expect(screen.getByRole('radio', { name: 'All' })).toBeChecked())
    await findMessage('alert', `Could not log Weed. ${GONE}`)
    expect(alerts(GONE)).toHaveLength(1)
    expect(chores()).toHaveFocus()
  })

  it('says it at the top when only this chore moved to another room', async () => {
    const { routes, user } = await openGarden()
    routes['GET /api/chores'] = { body: { chores: [{ ...weed, ...inKitchen }, water] } }
    routes['POST /api/chores/10/logs'] = refuse(MOVED)
    await user.click(screen.getByRole('button', { name: 'Log Weed' }))

    await findMessage('alert', `Could not log Weed. ${MOVED}`)
    expect(screen.queryByRole('button', { name: 'Log Weed' })).not.toBeInTheDocument()
    expect(chores()).toHaveFocus()
  })

  it('says it under the chore when its row stays, and not again when the person goes on', async () => {
    const { routes, user } = await openGarden()
    // Read from JSON each time, the same list is a new one.
    const choresAnswer = vi.fn(() => ({ body: structuredClone({ chores: [weed, water] }) }))
    const roomsAnswer = vi.fn(() => ({ body: structuredClone(homeWithGarden) }))
    routes['GET /api/chores'] = choresAnswer
    routes['GET /api/rooms'] = roomsAnswer
    routes['POST /api/chores/10/logs'] = refuse(MOVED)
    await user.click(screen.getByRole('button', { name: 'Log Weed' }))
    await findMessage('alert', MOVED)
    await waitFor(() => expect(choresAnswer).toHaveBeenCalled())
    await waitFor(() => expect(roomsAnswer).toHaveBeenCalled())
    expect(alerts('Could not log')).toHaveLength(0)

    await user.click(screen.getByRole('radio', { name: 'Kitchen' }))
    expect(alerts(MOVED)).toHaveLength(0)
  })
})

describe('the log sheet', () => {
  it('stays with the note and the reason when the chore moved, and logs with a second tap', async () => {
    const needsNote = { ...weed, requiresNote: true }
    const { routes, fetchMock, user } = await openGarden([needsNote, water])
    await user.click(screen.getByRole('button', { name: 'Log Weed' }))
    await user.type(screen.getByLabelText(/^Note/), 'Behind the shed')
    const choresAnswer = vi.fn(() => ({
      body: { chores: [{ ...needsNote, ...inKitchen }, water] },
    }))
    routes['GET /api/chores'] = choresAnswer
    routes['POST /api/chores/10/logs'] = refuse(MOVED)
    await user.click(screen.getByRole('button', { name: /^Log it/ }))

    await findMessage('alert', MOVED)
    await waitFor(() => expect(choresAnswer).toHaveBeenCalled())
    const sheet = screen.getByRole('dialog')
    expect(within(sheet).getByLabelText(/^Note/)).toHaveValue('Behind the shed')
    expect(alerts(MOVED)).toHaveLength(1)

    routes['POST /api/chores/10/logs'] = {
      status: 201,
      body: {
        log: {
          id: 50,
          chore: { ...needsNote, ...inKitchen },
          user: { id: 1, username: 'Alp', color: 'blue' },
          option: null,
          quantity: 1,
          note: 'Behind the shed',
          doneAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          rooms: [{ id: 1, name: 'Kitchen', floorName: null }],
          pointsEarned: 2,
        },
        sameDay: null,
      },
    }
    // Past the pause in which a second tap counts as the same one.
    const later = Date.now() + 1000
    vi.spyOn(Date, 'now').mockImplementation(() => later)
    await user.click(within(sheet).getByRole('button', { name: /^Log it/ }))
    await findMessage('status', 'Logged Weed')
    expect(sentBodies(fetchMock, 'POST', '/api/chores/10/logs')[1].note).toBe('Behind the shed')
    // The row is in another room now, so the focus moves on.
    await waitFor(() => expect(chores()).toHaveFocus())
  })
})
