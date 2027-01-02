// A join link that someone opens who is in a household already, or in a trial. Through the whole app
// with a fake API.

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { isTrialLogin, markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

const LINK = '/start?code=ABCD2345'
const LOG_OUT = '/api/auth/logout'

const inTrial = {
  ...alpInFlat,
  role: 'owner',
  household: {
    ...alpInFlat.household,
    name: 'The Treehouse',
    trialEndsAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  },
}

function openLink(user, invite, extra = {}, path = LINK) {
  markLogin({ isTrial: user === inTrial })
  const routes = {
    'GET /api/auth/me': { body: { user } },
    'GET /api/household/invite/ABCD2345': invite,
    ...extra,
  }
  const fetchMock = mockApi(routes)
  renderApp(path)
  return { routes, fetchMock, user: userEvent.setup() }
}

const toHouse = { body: { household: { name: 'Beach House', isMine: false } } }

describe('in a trial', () => {
  const withAccount = { ...alpInFlat, householdId: null, household: null }

  it('says that joining ends the trial, and ends it only with the new account, with the invite kept', async () => {
    const { routes, fetchMock, user } = openLink(inTrial, toHouse, {
      'POST /api/auth/register': { status: 400, body: { error: 'The email is not valid.' } },
    })

    expect(
      await screen.findByRole('heading', { name: 'You are invited to Beach House' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/^Joining ends the trial/)).toBeInTheDocument()
    // The way to an account in the trial's note would not join this household.
    expect(screen.queryByRole('link', { name: 'Make an account' })).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', LOG_OUT)).toEqual([])

    await user.click(screen.getByRole('link', { name: 'Make an account or log in' }))

    expect(await screen.findByRole('heading', { name: 'Make an account' })).toBeInTheDocument()
    expect(await screen.findByText('You are invited to Beach House')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Your name'), 'Alp')
    await user.type(screen.getByLabelText('Email'), 'alp@example.com')
    await user.type(screen.getByLabelText(/^Password/), 'my-password')
    await user.click(screen.getByRole('button', { name: 'Make an account' }))

    // Refused: the trial is still there.
    expect(await screen.findByText('The email is not valid.')).toBeInTheDocument()
    expect(isTrialLogin()).toBe(true)

    routes['POST /api/auth/register'] = () => {
      routes['GET /api/auth/me'] = { body: { user: withAccount } }
      return { status: 201, body: {} }
    }
    await user.click(screen.getByRole('button', { name: 'Make an account' }))

    expect(await screen.findByRole('button', { name: 'Join household' })).toBeInTheDocument()
    expect(screen.getByLabelText('Invite code')).toHaveValue('ABCD2345')
    expect(isTrialLogin()).toBe(false)
  })

  it('a login with an account that is there already ends it too', async () => {
    const { routes, user } = openLink(inTrial, toHouse, {
      'POST /api/auth/login': { status: 401, body: { error: 'Invalid credentials.' } },
    })
    await user.click(await screen.findByRole('link', { name: 'Make an account or log in' }))
    await user.click(await screen.findByRole('link', { name: 'Log in' }))
    await user.type(await screen.findByLabelText('Email'), 'alp@example.com')
    await user.type(screen.getByLabelText('Password'), 'my-password')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByText('Wrong email or password.')).toBeInTheDocument()
    expect(isTrialLogin()).toBe(true)

    routes['POST /api/auth/login'] = () => {
      routes['GET /api/auth/me'] = { body: { user: withAccount } }
      return { body: {} }
    }
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('button', { name: 'Join household' })).toBeInTheDocument()
    expect(isTrialLogin()).toBe(false)
  })

  it('goes back to the trial, which did not end', async () => {
    const { fetchMock, user } = openLink(inTrial, toHouse)

    await user.click(await screen.findByRole('link', { name: 'Back to the trial' }))

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', LOG_OUT)).toEqual([])
  })
})

describe('in another household', () => {
  const inBeachHouse = {
    ...alpInFlat,
    householdId: 9,
    household: { ...alpInFlat.household, id: 9, name: 'Beach House' },
  }
  const me = { id: 1, username: 'Alp', role: 'member' }
  const mia = { id: 2, username: 'Mia', role: 'owner' }
  const flatWith = (...members) => ({
    'GET /api/household': {
      body: { household: { ...alpInFlat.household, inviteCode: null, members } },
    },
  })

  it('leaves it and joins with one button', async () => {
    const { routes, fetchMock, user } = openLink(alpInFlat, toHouse, flatWith(me, mia))
    routes['POST /api/household/join'] = () => {
      routes['GET /api/auth/me'] = { body: { user: inBeachHouse } }
      return {
        body: { message: 'You have joined Beach House.', household: inBeachHouse.household },
      }
    }

    expect(
      await screen.findByText(
        'Leave Flat 4B and join Beach House? Your logs stay, but you leave the points list.',
      ),
    ).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/household/join')).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Leave and join' }))

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
    expect(await findMessage('status', 'You joined Beach House.')).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/household/join')).toEqual([
      { inviteCode: 'ABCD2345', leavesHousehold: true, deletesHousehold: false },
    ])
  })

  it('a member who just became the last one reads the other question first', async () => {
    const { routes, user } = openLink(alpInFlat, toHouse, flatWith(me, mia))
    const button = await screen.findByRole('button', { name: 'Leave and join' })
    routes['POST /api/household/join'] = {
      status: 409,
      body: { error: 'You are the last one in Flat 4B now. Nothing is deleted yet.' },
    }
    Object.assign(routes, flatWith({ ...me, role: 'owner' }))

    await user.click(button)

    expect(await findMessage('alert', 'Nothing is deleted yet.')).toBeInTheDocument()
    expect(await screen.findByText(/so Flat 4B is deleted for good/)).toBeInTheDocument()
  })

  it('sends an owner with others at home to People first, with the invite kept', async () => {
    const owner = { ...alpInFlat, role: 'owner' }
    const { user } = openLink(
      owner,
      toHouse,
      flatWith({ ...me, role: 'owner' }, { ...mia, role: 'member' }),
    )

    await user.click(await screen.findByRole('link', { name: 'Pick a new owner' }))

    expect(await screen.findByRole('heading', { name: 'People' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Leave and join' })).not.toBeInTheDocument()
  })

  it('has a way back', async () => {
    const { user } = openLink(alpInFlat, toHouse)

    await user.click(await screen.findByRole('link', { name: 'Stay in Flat 4B' }))

    expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
  })
})

it('says it to someone who is in that household already', async () => {
  const { user } = openLink(alpInFlat, {
    body: { household: { name: 'Flat 4B', isMine: true } },
  })

  expect(
    await screen.findByRole('heading', { name: 'You are already in Flat 4B' }),
  ).toBeInTheDocument()
  await user.click(screen.getByRole('link', { name: 'Go to Chores' }))
  expect(await screen.findByRole('heading', { name: 'Chores' })).toBeInTheDocument()
})

it('says it when the invite has stopped working', async () => {
  openLink(alpInFlat, { status: 404, body: { error: 'No household has this invite code.' } })

  expect(
    await screen.findByRole('heading', { name: 'This invite has stopped working' }),
  ).toBeInTheDocument()
  expect(screen.getByText('Ask for a new one.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Go to Chores' })).toBeInTheDocument()
})

it('says it when the link was cut on its way', async () => {
  const cut = { 'GET /api/household/invite/ABCD234': { status: 404, body: { error: 'No.' } } }
  openLink(alpInFlat, toHouse, cut, '/start?code=ABCD234')

  expect(
    await screen.findByRole('heading', { name: 'A part of this link is missing' }),
  ).toBeInTheDocument()
  expect(screen.getByText('Open the whole link, or ask for the code.')).toBeInTheDocument()
})

it('tries again when the invite did not load', async () => {
  const { routes, user } = openLink(alpInFlat, {
    status: 503,
    body: { error: 'The database is not available.' },
  })

  expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()
  routes['GET /api/household/invite/ABCD2345'] = toHouse
  await user.click(screen.getByRole('button', { name: 'Try again' }))

  expect(
    await screen.findByRole('heading', { name: 'You are invited to Beach House' }),
  ).toBeInTheDocument()
})
