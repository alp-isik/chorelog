// "Try the app": the button on the first page, the note on the pages of a trial,
// what a trial leaves out, the account that keeps it, and its end. Through the whole app with a fake API.

import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getLogin, markLogin } from '../auth/loginMark'
import { INVENTED_NAME } from '../pages/KeepTrialPage'
import { alp, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'
import { flatHome } from '../test/homes'
import PEOPLE from '../../../backend/data/examplePeople'
import { trialEndText } from './trialEnd'

const TRY = 'Try the app'
const OVER = /^Your trial is over\./

const nora = {
  ...alp,
  id: 7,
  username: 'Nora',
  role: 'owner',
  color: 'blue',
  householdId: 9,
  household: {
    id: 9,
    name: 'The Treehouse',
    timeZone: 'Europe/Oslo',
    trialEndsAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  },
}
const household = {
  ...nora.household,
  inviteCode: null,
  members: [nora, { id: 8, username: 'Elias', role: 'member', color: 'green' }],
}
const ended = { status: 401, body: { error: 'Invalid or expired token.' } }

function setUp(path, routes = {}) {
  const allRoutes = {
    'POST /api/auth/trial': { status: 201, body: { user: { id: 7 } } },
    'GET /api/auth/me': { body: { user: nora } },
    'GET /api/household': { body: { household: household } },
    ...routes,
  }
  const fetchMock = mockApi(allRoutes)
  renderApp(path)
  return { routes: allRoutes, fetchMock, user: userEvent.setup() }
}

function openTrial(path, routes) {
  markLogin({ isTrial: true })
  return setUp(path, routes)
}

describe('the button', () => {
  it('opens a trial from the first page, in the time zone of the phone', async () => {
    const { fetchMock, user } = setUp('/')
    await user.click(await screen.findByRole('button', { name: TRY }))

    const note = await screen.findByRole('complementary', { name: 'Trial' })
    expect(note).toHaveTextContent(/^Trial with invented people\s?Ends tomorrow at/)
    expect(screen.getByRole('heading', { level: 1, name: 'Chores' })).toBeInTheDocument()
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
    expect(sentBodies(fetchMock, 'POST', '/api/auth/trial')).toEqual([{ timeZone }])
  })

  it('sends one request for two taps, and shows an error under it', async () => {
    let answer
    const { fetchMock, user } = setUp('/login', {
      'POST /api/auth/trial': () => new Promise((resolve) => (answer = resolve)),
    })
    const button = await screen.findByRole('button', { name: TRY })
    expect(button).toHaveAccessibleDescription('Just looking?')
    await user.click(button)
    await user.click(screen.getByRole('button', { name: 'Opening…' }))
    expect(sentBodies(fetchMock, 'POST', '/api/auth/trial')).toHaveLength(1)

    answer({ status: 503, body: { error: 'Too many people try ChoreLog now. Try again later.' } })

    expect(await findMessage('alert', 'Too many people try ChoreLog now.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: TRY })).toBeInTheDocument()
    expect(getLogin()).toBeNull()
  })

  it('is not there for someone with an invite', async () => {
    setUp('/register?code=BCDFGHJK', {
      'GET /api/household/invite/BCDFGHJK': { body: { household: { name: 'Flat 4B' } } },
    })

    expect(await screen.findByText('You are invited to Flat 4B')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: TRY })).not.toBeInTheDocument()
  })
})

describe('in a trial', () => {
  it('People says that nobody can be invited', async () => {
    openTrial('/people')

    expect(await screen.findByText(/^In a trial you can't invite anyone\./)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Invite someone' })).not.toBeInTheDocument()
  })

  it('the settings have the names and the time zone, and nothing that needs an account', async () => {
    openTrial('/people/settings')

    expect(await screen.findByRole('textbox', { name: 'Your name' })).toHaveValue('Nora')
    expect(screen.getByRole('textbox', { name: 'Household name' })).toHaveValue('The Treehouse')
    for (const name of [/email/i, /password/i, /log out everywhere/i, /leave/i, /delete/i]) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
  })

  it.each(['/people', '/people/settings'])(
    '"Log out" on %s ends it after a question, also on a phone that had a login',
    async (path) => {
      localStorage.setItem('chorelog.hadLogin', 'yes')
      const { fetchMock, user } = openTrial(path)

      await user.click(await screen.findByRole('button', { name: 'Log out' }))
      const question = screen.getByText(/^Log out\? That ends the trial/)
      expect(question).toHaveFocus()
      // Not the household: the invented people go.
      expect(question).toHaveTextContent('With an account, you keep its chores and your own logs.')
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(screen.getByRole('button', { name: 'Log out' })).toHaveFocus()
      expect(sentBodies(fetchMock, 'POST', '/api/auth/logout')).toHaveLength(0)

      await user.click(screen.getByRole('button', { name: 'Log out' }))
      await user.click(screen.getByRole('button', { name: 'Log out' }))

      expect(await screen.findByRole('button', { name: TRY })).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: 'Make an account' })).toBeInTheDocument()
      expect(screen.getByText('You ended the trial.')).toBeInTheDocument()
      expect(screen.queryByText(OVER)).not.toBeInTheDocument()
      expect(getLogin()).toBeNull()
    },
  )

  it('stays when the API does not answer the log out', async () => {
    const { user } = openTrial('/people', {
      'POST /api/auth/logout': { status: 503, body: { error: 'The database is down.' } },
    })
    await user.click(await screen.findByRole('button', { name: 'Log out' }))
    await user.click(screen.getByRole('button', { name: 'Log out' }))

    expect(await findMessage('alert', 'The database is down.')).toBeInTheDocument()
    expect(getLogin()).not.toBeNull()
  })
})

describe('"Make an account" in the note', () => {
  const real = {
    ...nora,
    username: 'Işık',
    email: 'isik@test.com',
    household: { ...nora.household, trialEndsAt: null },
  }
  const KEEP = 'POST /api/auth/keep-trial'
  const REGISTER = 'POST /api/auth/register'
  const KEEP_IT = 'Keep The Treehouse'
  const START_NEW = 'Start a new household'
  const JOIN = 'Join with a code'

  // On the question, from the note over Points.
  async function openQuestion(routes) {
    const app = openTrial('/points', routes)
    const note = within(await screen.findByRole('complementary', { name: 'Trial' }))
    await app.user.click(note.getByRole('link', { name: 'Make an account' }))
    await screen.findByRole('heading', { level: 1, name: 'Which household?' })
    return app
  }

  async function pick(user, name) {
    await user.click(screen.getByRole('button', { name }))
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1, name: 'Make an account' })).toHaveFocus(),
    )
  }

  // On the form to keep the household of the trial.
  async function openForm(routes) {
    const app = await openQuestion(routes)
    await pick(app.user, KEEP_IT)
    return app
  }

  async function fillIn(user) {
    await user.type(screen.getByLabelText('Your name'), ' Işık ')
    await user.type(screen.getByLabelText('Email'), 'isik@test.com')
    await user.type(screen.getByLabelText(/^Password/), 'my-pass-12')
  }

  const send = (user) => user.click(screen.getByRole('button', { name: 'Make an account' }))

  it('keeps the household: the note is gone, a message says that it is theirs, and it asks for the rooms', async () => {
    const { routes, fetchMock, user } = await openForm()
    // The page says it all: no second note over it.
    expect(screen.queryByRole('complementary', { name: 'Trial' })).not.toBeInTheDocument()
    expect(screen.getByText(/becomes yours, with its chores/)).toHaveTextContent('The Treehouse')
    expect(screen.getByText('All invented people and logs go.')).toBeInTheDocument()
    routes[KEEP] = () => {
      routes['GET /api/auth/me'] = { body: { user: real } }
      return { body: { user: { id: 7 } } }
    }

    await fillIn(user)
    await send(user)

    expect(await findMessage('status', 'The Treehouse is yours now.')).toBeInTheDocument()
    const question = { level: 1, name: 'Which rooms do you have?' }
    await waitFor(() => expect(screen.getByRole('heading', question)).toHaveFocus())
    expect(screen.queryByRole('complementary', { name: 'Trial' })).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/auth/keep-trial')).toEqual([
      { username: 'Işık', email: 'isik@test.com', password: 'my-pass-12' },
    ])
    expect(getLogin()).not.toMatch(/^trial-/)
    expect(localStorage.getItem('chorelog.hadLogin')).toBe('yes')
  })

  async function keepIt(more = {}) {
    const app = await openForm({
      ...more,
      'GET /api/rooms': { body: flatHome },
      'PUT /api/rooms': { body: flatHome },
    })
    app.routes[KEEP] = () => {
      app.routes['GET /api/auth/me'] = { body: { user: real } }
      return { body: { user: { id: 7 } } }
    }
    await fillIn(app.user)
    await send(app.user)
    expect(await screen.findByRole('checkbox', { name: 'Kitchen' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Hallway' })).not.toBeChecked()
    return app
  }

  it('starts the question with the rooms of the trial, and Chores opens after the save', async () => {
    const { fetchMock, user } = await keepIt()
    await user.click(screen.getByRole('checkbox', { name: 'Hallway' }))
    await user.click(screen.getByRole('button', { name: 'Save rooms' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Chores' })).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PUT', '/api/rooms')).toHaveLength(1)
  })

  it('"Keep the rooms of the trial" saves nothing, also after a tap on a room', async () => {
    const { fetchMock, user } = await keepIt()
    expect(screen.queryByRole('button', { name: 'Skip for now' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: 'Hallway' }))
    await user.click(screen.getByRole('button', { name: 'Keep the rooms of the trial' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Chores' })).toBeInTheDocument()
    expect(sentBodies(fetchMock, 'PUT', '/api/rooms')).toEqual([])
  })

  it('shows nothing of the invented logs in "Your usual" after it', async () => {
    const makeChore = (id, name) => ({
      id,
      name,
      basePoints: 3,
      priority: 'low',
      hasOptions: false,
      requiresNote: false,
      category: null,
      options: [],
    })
    const [cats, dishes] = [makeChore(1, 'Feed the cats'), makeChore(2, 'Dishes')]
    const plants = makeChore(3, 'Water the plants')
    const invented = [cats, cats, dishes, dishes, plants, plants].map((chore, index) => ({
      id: index + 1,
      chore,
      user: { id: nora.id, username: 'Nora' },
      quantity: 1,
      doneAt: new Date().toISOString(),
    }))
    localStorage.setItem('chorelog.hadLogin', 'yes')
    const routes = {
      'GET /api/chores': { body: { chores: [cats, dishes, plants] } },
      'GET /api/logs?days=30': { body: { logs: invented } },
    }
    const app = openTrial('/', { ...routes, 'GET /api/rooms': { body: flatHome } })
    expect(await screen.findByRole('heading', { name: 'Your usual' })).toBeInTheDocument()
    app.routes[KEEP] = () => {
      app.routes['GET /api/auth/me'] = { body: { user: real } }
      app.routes['GET /api/logs?days=30'] = { body: { logs: [] } }
      return { body: { user: { id: 7 } } }
    }

    const note = within(screen.getByRole('complementary', { name: 'Trial' }))
    await app.user.click(note.getByRole('link', { name: 'Make an account' }))
    await screen.findByRole('heading', { level: 1, name: 'Which household?' })
    await pick(app.user, KEEP_IT)
    await fillIn(app.user)
    await send(app.user)
    await app.user.click(await screen.findByRole('button', { name: 'Keep the rooms of the trial' }))

    expect(await screen.findByRole('button', { name: 'Log Feed the cats' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Your usual' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Usual at home' })).not.toBeInTheDocument()
  })

  it('asks first which household, and what each one means', async () => {
    await openQuestion()

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: KEEP_IT })).toHaveAccessibleDescription(
      'Your changes and your logs stay. The invented people go.',
    )
    expect(screen.getByRole('button', { name: START_NEW })).toHaveAccessibleDescription(
      'A fresh start, with a name you pick.',
    )
    expect(screen.getByRole('button', { name: JOIN })).toHaveAccessibleDescription(
      'Someone at home uses ChoreLog and gave you a code.',
    )
    expect(screen.getByRole('link', { name: 'Log out on People' })).toHaveAttribute(
      'href',
      '/people',
    )
  })

  it.each([
    {
      choice: START_NEW,
      next: 'After this, you name your new household.',
      field: 'Household name',
    },
    { choice: JOIN, next: 'After this, you type the code from home.', field: 'Invite code' },
  ])('"$choice" makes an account in no household, and opens that form', async (row) => {
    const { routes, fetchMock, user } = await openQuestion()
    await pick(user, row.choice)
    expect(screen.getByText(row.next)).toBeInTheDocument()
    expect(screen.getByText(/what you did in it are deleted/)).toHaveTextContent('The Treehouse')
    routes[REGISTER] = () => {
      routes['GET /api/auth/me'] = { body: { user: { ...alp, id: 20 } } }
      return { status: 201, body: { user: { id: 20 } } }
    }

    await fillIn(user)
    await send(user)

    expect(await screen.findByLabelText(row.field)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Your household' })).toBeInTheDocument()
    // Not "You are not in The Treehouse any more": they picked this.
    expect(screen.queryByText(/The Treehouse/)).not.toBeInTheDocument()
    expect(sentBodies(fetchMock, 'POST', '/api/auth/register')).toEqual([
      { username: 'Işık', email: 'isik@test.com', password: 'my-pass-12' },
    ])
    expect(sentBodies(fetchMock, 'POST', '/api/auth/keep-trial')).toHaveLength(0)
    expect(getLogin()).not.toMatch(/^trial-/)
  })

  it.each([START_NEW, JOIN])('a refused account after "%s" leaves the trial', async (choice) => {
    const { user } = await openQuestion({
      [REGISTER]: { status: 409, body: { error: 'That email is already registered.' } },
    })
    await pick(user, choice)
    await fillIn(user)
    await send(user)

    expect(await findMessage('alert', 'That email is already registered.')).toBeInTheDocument()
    expect(getLogin()).toMatch(/^trial-/)
    await user.click(screen.getByRole('link', { name: 'Go to People' }))
    expect(await screen.findByText('Elias')).toBeInTheDocument()
  })

  it('the arrow goes back to the question, and another pick keeps what was typed', async () => {
    const { user } = await openQuestion()
    await pick(user, START_NEW)
    await user.type(screen.getByLabelText('Email'), 'isik@test.com')

    await user.click(screen.getByRole('link', { name: 'Back to Which household?' }))
    expect(await screen.findByRole('heading', { name: 'Which household?' })).toHaveFocus()
    await pick(user, JOIN)

    expect(screen.getByLabelText('Email')).toHaveValue('isik@test.com')
  })

  it.each([KEEP_IT, START_NEW, JOIN])(
    'after "%s", the name is the one picked in the trial, and never the invented one',
    async (choice) => {
      const first = await openQuestion()
      await pick(first.user, choice)
      expect(INVENTED_NAME).toBe(PEOPLE.nora)
      expect(screen.getByLabelText('Your name')).toHaveValue('')
      cleanup()

      const second = await openQuestion({
        'GET /api/auth/me': { body: { user: { ...nora, username: 'Hilde' } } },
      })
      await pick(second.user, choice)
      expect(screen.getByLabelText('Your name')).toHaveValue('Hilde')
    },
  )

  it('says what is wrong at its field, and what the API refused', async () => {
    const { fetchMock, user } = await openForm({
      [KEEP]: { status: 409, body: { error: 'That email is already registered.' } },
    })

    await send(user)
    expect(screen.getByLabelText('Your name')).toHaveFocus()
    expect(sentBodies(fetchMock, 'POST', '/api/auth/keep-trial')).toHaveLength(0)
    await fillIn(user)
    await send(user)

    expect(await findMessage('alert', 'That email is already registered.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveFocus()
    expect(getLogin()).toMatch(/^trial-/)
    // The login page would end the trial, so the way there says it first.
    expect(screen.getByText('To use that account, log out of this trial first.')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Go to People' })).toHaveAttribute('href', '/people')
  })

  it('after a lost answer, a second try that finds the trial gone leads to the login', async () => {
    const { routes, user } = await openForm({
      [KEEP]: { status: 503, body: { error: 'The database is down.' } },
    })
    await fillIn(user)
    await send(user)
    await findMessage('alert', 'The database is down.')

    // The first one was saved after all: the old login is no good.
    routes[KEEP] = ended
    await send(user)

    expect(await screen.findByText(/^Your account may be made already/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument()
  })

  it('is not there in a real household', async () => {
    markLogin()
    setUp('/keep-trial', { 'GET /api/auth/me': { body: { user: real } } })

    expect(await screen.findByRole('heading', { level: 1, name: 'Chores' })).toBeInTheDocument()
  })
})

describe('the end', () => {
  it('is told on the login page, also when the app opens a day later', async () => {
    openTrial('/', { 'GET /api/auth/me': ended })

    expect(await screen.findByText(OVER)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: TRY })).toBeInTheDocument()
    expect(getLogin()).toBeNull()
  })

  it('is told when it comes in the middle, or in another tab', async () => {
    openTrial('/people')
    await screen.findByText('Elias')

    localStorage.removeItem('chorelog.login')
    window.dispatchEvent(new Event('storage'))

    expect(await screen.findByText(OVER)).toBeInTheDocument()
  })

  it('a real login that ends after a trial reads its own words', async () => {
    const { routes, user } = openTrial('/', { 'GET /api/auth/me': ended })
    await screen.findByText(OVER)
    routes['POST /api/auth/login'] = { body: { user: { id: 1 } } }
    routes['GET /api/auth/me'] = { body: { user: alp } }
    await user.type(screen.getByLabelText('Email'), 'alp@test.com')
    await user.type(screen.getByLabelText('Password'), 'my-pass-12{Enter}')
    await screen.findByRole('heading', { name: 'Your household' })

    localStorage.removeItem('chorelog.login')
    window.dispatchEvent(new Event('storage'))

    await waitFor(() =>
      expect(screen.getByText('You were logged out. Log in again.')).toBeInTheDocument(),
    )
  })

  it('is in the day and time of the household', () => {
    const nextHome = { trialEndsAt: '2026-12-25T23:30:00Z', timeZone: 'Europe/Oslo' }

    expect(trialEndText(nextHome, '2026-12-25')).toMatch(/^tomorrow at (00:30|12:30.AM)$/)
    expect(trialEndText(nextHome, '2026-12-26')).toMatch(/^today at (00:30|12:30.AM)$/)
  })
})
