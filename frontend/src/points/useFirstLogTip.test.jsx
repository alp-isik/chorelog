// The tip on the note on Chores that says how to log, through the whole app with a fake API.

import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, mockApi, renderApp, sentBodies } from '../test/helpers'

const TIP = 'Tap the check to log a chore, the three dots for yesterday.'
const POINTS = 'GET /api/group/points?period=month'

const dishes = {
  id: 10,
  name: 'Dishes',
  basePoints: 2,
  priority: 'medium',
  hasOptions: false,
  requiresComment: false,
  category: null,
  options: [],
}

// mine, mias: the points of this month. longest: Alp's most days in a row ever.
function setUp({ mine = 0, mias = 0, longest = 0, logs = [] }) {
  markLogin()
  const pointsOf = (own) => ({
    body: {
      period: 'month',
      since: null,
      timeZone: 'Europe/Oslo',
      members: [
        { id: 1, username: 'Alp', role: 'member', points: own },
        { id: 2, username: 'Mia', role: 'owner', points: mias },
      ],
    },
  })
  const routes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/tasks': { body: { tasks: [dishes] } },
    'GET /api/completions?days=30': { body: { completions: logs } },
    'GET /api/group/streaks': {
      body: { timeZone: 'Europe/Oslo', members: [{ id: 1, streak: 0, longest, days: [] }] },
    },
    [POINTS]: pointsOf(mine),
    'POST /api/tasks/10/complete': () => {
      routes[POINTS] = pointsOf(4)
      const completedAt = new Date().toISOString()
      return {
        status: 201,
        body: { completion: { id: 9, task: dishes, option: null, pointsEarned: 4, completedAt } },
      }
    },
  }
  const fetchMock = mockApi(routes)
  renderApp('/')
  return { fetchMock, user: userEvent.setup() }
}

const findNote = () => screen.findByRole('region', { name: 'Points of everyone' })
// The parts of the bar on the note: the only things there with a width of their own.
const barParts = (note) => note.querySelectorAll('[style*="width"]')

it('shows under the points of the others, and stays there after the first log', async () => {
  const { user } = setUp({ mias: 24 })

  const note = await findNote()
  expect(note).toHaveTextContent('Mia 24')
  expect(barParts(note)).toHaveLength(1)
  expect(note).toHaveTextContent(TIP)

  await user.click(screen.getByRole('button', { name: 'Log Dishes' }))
  await waitFor(() => expect(barParts(note)).toHaveLength(2))
  expect(note).toHaveTextContent('Alp (you) 4')
  // No chore moves under the finger.
  expect(note).toHaveTextContent(TIP)
})

it('shows no bar with nobody in it, and gives its place to the first points', async () => {
  const { user } = setUp({})

  const note = await findNote()
  expect(note).toHaveTextContent(TIP)
  // Only the room of the bar is there.
  expect(barParts(note)).toHaveLength(0)

  await user.click(screen.getByRole('button', { name: 'Log Dishes' }))
  await waitFor(() => expect(barParts(note)).toHaveLength(1))
  expect(note).toHaveTextContent('Alp (you) 4')
  expect(note).not.toHaveTextContent(TIP)
})

it('does not come back in a new month for a person who logged before', async () => {
  setUp({ longest: 3 })

  const note = await findNote()
  expect(note).toHaveTextContent('No points yet.')
  expect(note).not.toHaveTextContent(TIP)
})

it('asks nothing more of the API when the points or the logs show a log of yours', async () => {
  const { fetchMock } = setUp({ mine: 4 })

  expect(await findNote()).not.toHaveTextContent(TIP)
  expect(sentBodies(fetchMock, 'GET', '/api/group/streaks')).toHaveLength(0)
})
