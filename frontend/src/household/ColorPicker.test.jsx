// "Your color" on the People page, through the whole app with a fake API: the
// picks, the colors that others have, a failed save and the keyboard.

import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, findMessage, mockApi, renderApp, sentBodies } from '../test/helpers'

const COLORS = ['Blue', 'Green', 'Yellow', 'Orange', 'Pink', 'Purple', 'Teal', 'Brown']
const me = { id: 1, username: 'Alp', role: 'member', color: 'blue' }
const nora = { id: 2, username: 'Nora', role: 'owner', color: 'green' }

function householdAnswer(members) {
  return { body: { household: { ...alpInFlat.household, inviteCode: null, members } } }
}

// A fake API that saves the picks of Alp, like the real one.
function setUp({ members = [me, nora], routes: extra = {} } = {}) {
  markLogin()
  const routes = {
    'GET /api/auth/me': { body: { user: alpInFlat } },
    'GET /api/household': householdAnswer(members),
    'PATCH /api/household/my-color': ({ body }) => {
      saveColor(JSON.parse(body).color)
      return { body: {} }
    },
    ...extra,
  }
  function saveColor(color) {
    routes['GET /api/auth/me'] = { body: { user: { ...alpInFlat, color } } }
    routes['GET /api/household'] = householdAnswer([{ ...me, color }, ...members.slice(1)])
  }
  const fetchMock = mockApi(routes)
  renderApp('/people')
  const sent = () =>
    sentBodies(fetchMock, 'PATCH', '/api/household/my-color').map(({ color }) => color)
  return { routes, sent, saveColor, user: userEvent.setup() }
}

// A fake answer that waits for finish(answer).
function slowAnswer() {
  let finish
  const answer = new Promise((resolve) => {
    finish = resolve
  })
  return { finish, route: () => answer }
}

// Waits until the household is loaded: before that, no color can be picked.
async function findPicker() {
  const picker = within(await screen.findByRole('group', { name: 'Your color' }))
  await waitFor(() => expect(picker.getByRole('radio', { checked: true })).toBeEnabled())
  return picker
}

describe('your color', () => {
  it('has 8 colors. Yours is picked, and a taken one says who has it', async () => {
    setUp()

    const picker = await findPicker()

    const names = picker.getAllByRole('radio').map((radio) => radio.getAttribute('aria-label'))
    expect(names).toEqual(COLORS.map((name) => (name === 'Green' ? 'Green, taken by Nora' : name)))
    expect(picker.getByRole('radio', { name: 'Blue' })).toBeChecked()
    const taken = picker.getByRole('radio', { name: 'Green, taken by Nora' })
    expect(taken).toBeDisabled()
    // The letter of the owner.
    expect(picker.getByText('N')).toBeInTheDocument()
    expect(picker.getAllByRole('radio').filter((radio) => radio.disabled)).toEqual([taken])
  })

  it('shows a pick at once and saves it. The logs have the new color without a reload', async () => {
    const slow = slowAnswer()
    const log = {
      id: 9,
      user: { id: 1, username: 'Alp' },
      chore: { id: 4, name: 'Dishes' },
      option: null,
      quantity: 1,
      note: null,
      pointsEarned: 2,
      doneAt: '2026-12-01T10:00:00.000Z',
      createdAt: '2026-12-01T10:00:00.000Z',
    }
    const { user, sent, saveColor } = setUp({
      routes: {
        'PATCH /api/household/my-color': slow.route,
        'GET /api/logs/page': { body: { logs: [log], next: null } },
      },
    })
    const picker = await findPicker()

    await user.click(picker.getByRole('radio', { name: 'Purple' }))

    expect(picker.getByRole('radio', { name: 'Purple' })).toBeChecked()
    expect(sent()).toEqual(['purple'])
    saveColor('purple')
    slow.finish({ body: {} })
    expect(await findMessage('status', 'Saved your color: purple.')).toBeInTheDocument()
    expect(picker.getByRole('radio', { name: 'Purple' })).toBeChecked()

    await user.click(screen.getByRole('link', { name: 'History' }))
    const row = (await screen.findByText('Dishes', { exact: false })).closest('li')
    expect(within(row).getByText('A')).toHaveClass('bg-person-purple')
  })

  it('a color that someone took meanwhile goes back, says who, and shows as taken', async () => {
    const { routes, user } = setUp()
    const picker = await findPicker()
    routes['PATCH /api/household/my-color'] = () => {
      routes['GET /api/household'] = householdAnswer([me, { ...nora, color: 'pink' }])
      return { status: 409, body: { error: 'Nora has that color.' } }
    }

    await user.click(picker.getByRole('radio', { name: 'Pink' }))

    expect(await findMessage('alert', 'Nora has that color.')).toBeInTheDocument()
    expect(picker.getByRole('radio', { name: 'Blue' })).toBeChecked()
    expect(await picker.findByRole('radio', { name: 'Pink, taken by Nora' })).toBeDisabled()
    expect(picker.getByRole('radio', { name: 'Green' })).toBeEnabled()
    // Not on the taken color: it can't hold the focus.
    expect(picker.getByRole('radio', { name: 'Blue' })).toHaveFocus()
  })

  it('goes back when the API can not be reached, and a new pick takes the error away', async () => {
    const { routes, user } = setUp()
    const picker = await findPicker()
    const working = routes['PATCH /api/household/my-color']
    routes['PATCH /api/household/my-color'] = () => {
      throw new TypeError('Failed to fetch')
    }

    await user.click(picker.getByRole('radio', { name: 'Teal' }))
    const alert = await findMessage('alert', "Can't reach ChoreLog. Check your connection.")
    expect(picker.getByRole('radio', { name: 'Blue' })).toBeChecked()

    routes['PATCH /api/household/my-color'] = working
    await user.click(picker.getByRole('radio', { name: 'Teal' }))

    expect(alert).toBeEmptyDOMElement()
    expect(await findMessage('status', 'Saved your color: teal.')).toBeInTheDocument()
  })

  it('the arrow keys save only the color they stop on', async () => {
    const { user, sent } = setUp()
    const picker = await findPicker()

    picker.getByRole('radio', { name: 'Blue' }).focus()
    // Green is taken, so the first step is yellow.
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}')

    const pink = picker.getByRole('radio', { name: 'Pink' })
    expect(pink).toBeChecked()
    expect(sent()).toEqual([])
    expect(await findMessage('status', 'Saved your color: pink.')).toBeInTheDocument()
    expect(sent()).toEqual(['pink'])
    expect(pink).toHaveFocus()
  })

  it('a pick during a slow save goes after it, and the last one stays', async () => {
    const slow = slowAnswer()
    const { routes, user, sent } = setUp()
    const picker = await findPicker()
    const working = routes['PATCH /api/household/my-color']
    routes['PATCH /api/household/my-color'] = slow.route

    await user.click(picker.getByRole('radio', { name: 'Teal' }))
    await user.click(picker.getByRole('radio', { name: 'Orange' }))
    await user.click(picker.getByRole('radio', { name: 'Brown' }))
    expect(sent()).toEqual(['teal'])
    expect(picker.getByRole('radio', { name: 'Brown' })).toBeChecked()

    routes['PATCH /api/household/my-color'] = working
    // Nobody reads about teal: the person went on to brown.
    slow.finish({ status: 409, body: { error: 'Nora has that color.' } })

    expect(await findMessage('status', 'Saved your color: brown.')).toBeInTheDocument()
    expect(sent()).toEqual(['teal', 'brown'])
    expect(picker.getByRole('radio', { name: 'Brown' })).toBeChecked()
    expect(screen.queryByText('Nora has that color.')).not.toBeInTheDocument()
  })

  it('a save that fails after you left the page says so on the next one', async () => {
    const slow = slowAnswer()
    const { user } = setUp({ routes: { 'PATCH /api/household/my-color': slow.route } })
    const picker = await findPicker()

    await user.click(picker.getByRole('radio', { name: 'Teal' }))
    await user.click(screen.getByRole('link', { name: 'History' }))
    await screen.findByRole('heading', { level: 1, name: 'History' })
    slow.finish({ status: 409, body: { error: 'Nora has that color.' } })

    expect(
      await findMessage('alert', 'Could not save your color. Nora has that color.'),
    ).toBeInTheDocument()
  })

  it('in a household of 9, you can keep the color you share, and the others are taken', async () => {
    const others = COLORS.map((name, index) => ({
      id: index + 2,
      username: `Person ${index}`,
      role: 'member',
      color: name.toLowerCase(),
    }))
    setUp({ members: [me, ...others] })

    const picker = await findPicker()

    expect(picker.getByRole('radio', { name: 'Blue' })).toBeChecked()
    const free = picker.getAllByRole('radio').filter((radio) => !radio.disabled)
    expect(free.map((radio) => radio.getAttribute('aria-label'))).toEqual(['Blue'])
  })

  it('offers no color while the household did not load, and works after "Try again"', async () => {
    const { routes, user } = setUp({
      routes: {
        'GET /api/household': { status: 503, body: { error: 'The database is not available.' } },
      },
    })

    expect(await findMessage('alert', 'The database is not available.')).toBeInTheDocument()
    const pink = screen.getByRole('radio', { name: 'Pink' })
    expect(pink).toBeDisabled()
    // Pale: nobody knows if it is free. Your own one stays as it is.
    expect(pink.closest('label')).toHaveClass('reloading-old')
    expect(screen.getByRole('radio', { name: 'Blue' }).closest('label')).not.toHaveClass(
      'reloading-old',
    )
    routes['GET /api/household'] = householdAnswer([me, nora])
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    const picker = await findPicker()
    expect(picker.getByRole('radio', { name: 'Blue' })).toBeChecked()
    expect(picker.getByRole('radio', { name: 'Pink' }).closest('label')).not.toHaveClass(
      'reloading-old',
    )
  })

  // It keeps its room, so nothing moves when the people are there.
  it('says what a letter means only when someone else lives there', async () => {
    setUp()
    await findPicker()
    expect(screen.getByText('A letter means it is taken.')).not.toHaveClass('invisible')
    cleanup()

    setUp({ members: [me] })
    await findPicker()
    expect(screen.getByText('A letter means it is taken.')).toHaveClass('invisible')
  })
})
