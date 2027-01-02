// The frame of a page on a phone and on a computer: the menu, the top of the page, and a page with no menu.
// Which tabs show, and the open one on a phone: BottomNav.test.jsx.

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { alpInFlat, mockApi, onAComputer, onAPhone, renderApp } from '../test/helpers'

function openAs(user, path) {
  markLogin()
  mockApi({ 'GET /api/auth/me': { body: { user } } })
  renderApp(path)
}

function inATrial() {
  const trialEndsAt = new Date(Date.now() + 3_600_000).toISOString()
  return { ...alpInFlat, household: { ...alpInFlat.household, trialEndsAt } }
}

const dishes = {
  id: 10,
  name: 'Dishes',
  basePoints: 2,
  priority: 'medium',
  hasOptions: false,
  requiresNote: false,
  category: null,
  options: [],
}

// name: a picture in src/assets/pages/.
const pictures = (name, part = document) => part.querySelectorAll(`img[src*="${name}"]`)

describe('a page of a household on a phone', () => {
  beforeEach(onAPhone)

  it('comes before the tab bar for the Tab key, with the name and the light button in it', async () => {
    openAs(alpInFlat, '/people')
    await screen.findByRole('heading', { name: 'People', level: 1 })
    const main = screen.getByRole('main')

    const user = userEvent.setup()
    for (const name of ['ChoreLog', /^Switch to/]) {
      await user.tab()
      expect(document.activeElement).toHaveAccessibleName(name)
      expect(main).toContainElement(document.activeElement)
    }
    const bar = screen.getByRole('navigation', { name: 'Main' })
    expect(main.compareDocumentPosition(bar)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(screen.getAllByRole('button', { name: /^Switch to/ })).toHaveLength(1)
  })

  it('has its picture in the top bar, once', async () => {
    openAs(alpInFlat, '/history')
    await screen.findByRole('heading', { name: 'History', level: 1 })

    expect(pictures('stats-clipboard')).toHaveLength(1)
    expect(pictures('stats-clipboard', document.querySelector('.app-header'))).toHaveLength(1)
  })

  it('has the note of a trial on it, once', async () => {
    openAs(inATrial(), '/people')

    const note = await screen.findByRole('complementary', { name: 'Trial' })
    expect(screen.getByRole('main')).toContainElement(note)
  })
})

describe('a page of a household on a computer', () => {
  beforeEach(onAComputer)

  it('comes after the menu for the Tab key: the name, each page, then the light button', async () => {
    openAs(alpInFlat, '/people')
    await screen.findByRole('heading', { name: 'People', level: 1 })

    const user = userEvent.setup()
    for (const name of ['ChoreLog', 'Chores', 'Points', 'History', 'People', /^Switch to/]) {
      await user.tab()
      expect(document.activeElement).toHaveAccessibleName(name)
    }
    await user.tab()
    expect(screen.getByRole('main')).toContainElement(document.activeElement)
    expect(screen.getAllByRole('button', { name: /^Switch to/ })).toHaveLength(1)
  })

  it('goes from the menu to the tools of Chores, and then to the light button', async () => {
    markLogin()
    mockApi({
      'GET /api/auth/me': { body: { user: { ...alpInFlat, role: 'owner' } } },
      'GET /api/chores': { body: { chores: [dishes] } },
    })
    renderApp('/')
    const search = await screen.findByRole('searchbox', { name: 'Search chores' })

    const user = userEvent.setup()
    search.focus()
    for (const name of ['Edit list', /^Switch to/]) {
      await user.tab()
      expect(document.activeElement).toHaveAccessibleName(name)
    }
    expect(screen.getAllByRole('button', { name: /^Switch to/ })).toHaveLength(1)
  })

  it('has one menu, and its fill stands behind the open row', async () => {
    openAs(alpInFlat, '/people')

    const menu = within(await screen.findByRole('navigation', { name: 'Main' }))
    expect(menu.getByRole('link', { current: 'page' })).toHaveAccessibleName('People')
    expect(document.querySelector('.tab-fill')).toHaveStyle({ transform: 'translateY(300%)' })
    expect(screen.getAllByRole('link', { name: 'ChoreLog' })).toHaveLength(1)
  })

  it('has no Points in the menu of a household that hides them', async () => {
    openAs({ ...alpInFlat, household: { ...alpInFlat.household, pointsHidden: true } }, '/people')

    const menu = within(await screen.findByRole('navigation', { name: 'Main' }))
    const names = menu.getAllByRole('link').map((link) => link.textContent)
    expect(names).toEqual(['Chores', 'History', 'People'])
  })

  it('has its picture beside the heading, once, and no top bar', async () => {
    openAs(alpInFlat, '/history')
    const heading = await screen.findByRole('heading', { name: 'History', level: 1 })

    expect(pictures('stats-clipboard')).toHaveLength(1)
    expect(pictures('stats-clipboard', heading.parentElement)).toHaveLength(1)
    expect(document.querySelector('.app-header')).toBeNull()
  })

  it('has the note of a trial under the menu, once', async () => {
    openAs(inATrial(), '/people')

    const note = await screen.findByRole('complementary', { name: 'Trial' })
    expect(screen.getByRole('main')).not.toContainElement(note)
  })
})

describe('a page with no menu', () => {
  async function openLogIn() {
    mockApi({})
    renderApp('/login')
    await screen.findByRole('heading', { name: 'Log in' })
    return screen.getByRole('main')
  }

  it('has the name of the app, its line and the picture over the form on a phone, once', async () => {
    onAPhone()
    const main = await openLogIn()

    expect(screen.getAllByText('ChoreLog')).toHaveLength(1)
    expect(screen.getAllByText('Welcome back.')).toHaveLength(1)
    expect(main).toContainElement(screen.getByText('ChoreLog'))
    expect(pictures('login-door')).toHaveLength(1)
    expect(pictures('login-door', main)).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: /^Switch to/ })).toHaveLength(1)
  })

  it('has them beside the form on a computer, once', async () => {
    onAComputer()
    const main = await openLogIn()

    expect(screen.getAllByText('ChoreLog')).toHaveLength(1)
    expect(screen.getAllByText('Welcome back.')).toHaveLength(1)
    expect(main).not.toContainElement(screen.getByText('ChoreLog'))
    expect(pictures('login-door')).toHaveLength(1)
    expect(pictures('login-door', main)).toHaveLength(0)
    expect(screen.getAllByRole('button', { name: /^Switch to/ })).toHaveLength(1)
  })
})
