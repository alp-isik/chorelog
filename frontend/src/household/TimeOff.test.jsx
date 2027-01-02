// "Time off" on the People page through the whole app with a fake API: a person marks, changes and
// deletes their own days off, and reads who is off today.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

const mia = { id: 2, username: 'Mia', role: 'owner', color: 'pink' }
const alp = { id: 1, username: 'Alp', role: 'member', color: 'blue' }
const alpOff = { id: 7, userId: 1, from: '2026-12-06', to: '2026-12-08' }

beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-23T12:00:00Z'), toFake: ['Date'] }))
afterEach(() => vi.useRealTimers())

async function openTimeOff({ daysOff = [], routes = {} } = {}) {
  markLogin()
  const fetchMock = mockApi({
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/household': {
      body: { household: { ...alpInFlat.household, inviteCode: null, members: [alp, mia] } },
    },
    'GET /api/days-off': { body: { daysOff } },
    ...routes,
  })
  renderApp('/people')
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: 'Time off' }))
  return { fetchMock, user }
}

// The name of a day has the order of the phone's language.
function dayButton(number, month = 'December') {
  const calendar = within(screen.getByRole('group', { name: 'Days off' }))
  return calendar.getByRole('button', {
    name: new RegExp(`(${number} ${month}|${month} ${number})\\b`),
  })
}

it('saves days from a tap on the first to a tap on the last, also in the past', async () => {
  const saved = { id: 8, userId: 1, from: '2026-11-10', to: '2026-11-14' }
  const { fetchMock, user } = await openTimeOff({
    routes: { 'POST /api/days-off': { status: 201, body: saved } },
  })

  await user.click(screen.getByRole('button', { name: 'The month before' }))
  await user.click(dayButton(14, 'November'))
  await user.click(dayButton(10, 'November'))
  expect(dayButton(12, 'November')).toHaveAttribute('aria-pressed', 'true')
  await user.click(screen.getByRole('button', { name: /^Save/ }))

  expect(await findMessage('status', 'Saved time off')).toBeInTheDocument()
  expect(sentBodies(fetchMock, 'POST', '/api/days-off')).toEqual([
    { from: '2026-11-10', to: '2026-11-14' },
  ])
  expect(screen.getByRole('button', { name: 'Time off' })).toHaveFocus()
})

it('starts on today, for one day', async () => {
  const { fetchMock, user } = await openTimeOff({
    routes: { 'POST /api/days-off': { status: 201, body: {} } },
  })
  await user.click(screen.getByRole('button', { name: /^Save/ }))
  await findMessage('status', 'Saved time off')
  expect(sentBodies(fetchMock, 'POST', '/api/days-off')).toEqual([
    { from: '2026-12-23', to: '2026-12-23' },
  ])
})

it('changes days that are saved, and shows only your own', async () => {
  const miaOff = { id: 9, userId: 2, from: '2026-12-22', to: '2026-12-24' }
  const { fetchMock, user } = await openTimeOff({
    daysOff: [miaOff, alpOff],
    routes: { 'PATCH /api/days-off/7': { body: alpOff } },
  })
  expect(screen.getByText('Owner, off today')).toBeInTheDocument()

  await user.click(await screen.findByRole('button', { name: /^Change/ }))
  expect(dayButton(7)).toHaveAttribute('aria-pressed', 'true')
  await user.click(dayButton(6))
  await user.click(dayButton(9))
  await user.click(screen.getByRole('button', { name: /^Save/ }))

  await findMessage('status', 'Saved time off')
  expect(sentBodies(fetchMock, 'PATCH', '/api/days-off/7')).toEqual([
    { from: '2026-12-06', to: '2026-12-09' },
  ])
})

it('deletes days after a question', async () => {
  const { fetchMock, user } = await openTimeOff({
    daysOff: [alpOff],
    routes: { 'DELETE /api/days-off/7': { status: 204, body: null } },
  })
  await user.click(await screen.findByRole('button', { name: /^Delete/ }))
  expect(sentBodies(fetchMock, 'DELETE', '/api/days-off/7')).toHaveLength(0)

  await user.click(screen.getByRole('button', { name: 'Delete' }))

  expect(await findMessage('status', 'Deleted time off')).toBeInTheDocument()
  expect(sentBodies(fetchMock, 'DELETE', '/api/days-off/7')).toHaveLength(1)
})

it('says what is wrong when the days do not save, and keeps them', async () => {
  const error = 'You are off on some of these days already.'
  const { user } = await openTimeOff({
    routes: { 'POST /api/days-off': { status: 409, body: { error } } },
  })
  await user.click(dayButton(10))
  await user.click(screen.getByRole('button', { name: /^Save/ }))

  expect(await findMessage('alert', error)).toBeInTheDocument()
  expect(dayButton(10)).toHaveAttribute('aria-pressed', 'true')
})

it('can mark days when the saved ones do not load', async () => {
  await openTimeOff({
    routes: { 'GET /api/days-off': { status: 503, body: { error: 'No database.' } } },
  })
  expect(await findMessage('alert', 'No database.')).toBeInTheDocument()
  await waitFor(() => expect(screen.getByRole('button', { name: /^Save/ })).toBeEnabled())
})

it('says in your own card that you are off today, as the others see it', async () => {
  await openTimeOff({ daysOff: [{ id: 7, userId: 1, from: '2026-12-22', to: '2026-12-23' }] })
  const card = within(screen.getByRole('region', { name: 'You' }))
  expect(await card.findByText('Member, off today')).toBeInTheDocument()
})

it('says that picked days are not saved when the sheet closes', async () => {
  const { fetchMock, user } = await openTimeOff()
  await user.click(dayButton(11))
  await user.click(dayButton(12))
  await user.click(screen.getByRole('button', { name: 'Close' }))

  expect(await findMessage('alert', 'Your time off is not saved')).toBeInTheDocument()
  expect(sentBodies(fetchMock, 'POST', '/api/days-off')).toHaveLength(0)
})

it('takes "not saved" away when the days are saved after all', async () => {
  const { user } = await openTimeOff({
    routes: { 'POST /api/days-off': { status: 201, body: {} } },
  })
  await user.click(dayButton(11))
  await user.click(screen.getByRole('button', { name: 'Close' }))
  expect(await findMessage('alert', 'Your time off is not saved')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Time off' }))
  await user.click(dayButton(11))
  await user.click(screen.getByRole('button', { name: /^Save/ }))

  expect(await findMessage('status', 'Saved time off')).toBeInTheDocument()
  expect(screen.queryByText(/not saved/)).not.toBeInTheDocument()
})

it('closes with no word when nothing was picked', async () => {
  const { user } = await openTimeOff({ daysOff: [alpOff] })
  await user.click(await screen.findByRole('button', { name: /^Change/ }))
  await user.click(screen.getByRole('button', { name: 'Close' }))

  expect(screen.queryByRole('group', { name: 'Days off' })).not.toBeInTheDocument()
  expect(screen.queryByText(/not saved/)).not.toBeInTheDocument()
})

it('changes the saved days when the first tap is on one of them', async () => {
  const { fetchMock, user } = await openTimeOff({
    daysOff: [alpOff],
    routes: { 'PATCH /api/days-off/7': { body: alpOff } },
  })
  await screen.findByRole('button', { name: /^Change/ })
  await user.click(dayButton(7))
  expect(dayButton(6)).toHaveAttribute('aria-pressed', 'true')
  expect(dayButton(8)).toHaveAttribute('aria-pressed', 'true')
  await user.click(dayButton(10))
  await user.click(screen.getByRole('button', { name: /^Save/ }))

  await findMessage('status', 'Saved time off')
  expect(sentBodies(fetchMock, 'PATCH', '/api/days-off/7')).toEqual([
    { from: '2026-12-07', to: '2026-12-10' },
  ])
})

it('offers no save of today when it is off already', async () => {
  const { fetchMock, user } = await openTimeOff({
    daysOff: [{ id: 7, userId: 1, from: '2026-12-23', to: '2026-12-23' }],
  })
  await screen.findByRole('button', { name: /^Change/ })
  const saveButton = screen.getByRole('button', { name: 'Save' })
  expect(saveButton).toHaveAttribute('aria-disabled', 'true')
  await user.click(saveButton)
  expect(sentBodies(fetchMock, 'POST', '/api/days-off')).toHaveLength(0)
})
