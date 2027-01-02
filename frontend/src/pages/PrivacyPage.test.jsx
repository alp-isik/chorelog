// The privacy page, and what of it is still open.

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { markLogin } from '../auth/loginMark'
import { openFacts } from '../privacy/privacyFacts'
import { alpInFlat, mockApi, renderApp } from '../test/helpers'

const LINK = 'What ChoreLog stores about you'

it('opens in a new tab from "Make an account", so nothing typed there is lost', async () => {
  mockApi({})
  renderApp('/register')

  const link = await screen.findByRole('link', { name: LINK })
  expect(link).toHaveAttribute('href', '/privacy?from=%2Fregister')
  expect(link).toHaveAttribute('target', '_blank')
})

describe('the arrow in the tab that a form opened', () => {
  // canClose: the browser lets the page close its tab.
  async function tapArrow({ canClose, from = '/register?code=ABCD2345' }) {
    vi.stubGlobal('close', vi.fn())
    vi.stubGlobal('closed', canClose)
    mockApi({
      'GET /api/household/invite/ABCD2345': {
        body: { household: { name: 'Flat 4B', isMine: false } },
      },
    })
    renderApp(`/privacy?from=${encodeURIComponent(from)}`)
    const arrow = await screen.findByRole('link', { name: 'Back to Make an account' })
    await userEvent.setup().click(arrow)
  }

  it('closes the tab, as the form is still open in the first one', async () => {
    await tapArrow({ canClose: true })

    expect(window.close).toHaveBeenCalled()
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy' })).toBeInTheDocument()
  })

  it('goes to the form, with its invite, when the browser keeps the tab open', async () => {
    await tapArrow({ canClose: false })

    expect(await screen.findByText('You are invited to Flat 4B')).toBeInTheDocument()
  })

  it('never goes to an address outside the app', async () => {
    await tapArrow({ canClose: false, from: 'https://example.com/register' })

    expect(window.close).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { level: 1, name: 'Make an account' })).toBeInTheDocument()
  })
})

it('opens from the settings, with the way back', async () => {
  markLogin()
  mockApi({ 'GET /api/auth/me': { body: { user: alpInFlat } } })
  renderApp('/people/settings')
  await userEvent.setup().click(await screen.findByRole('link', { name: LINK }))

  expect(screen.getByRole('heading', { level: 1, name: 'Privacy' })).toHaveFocus()
  await userEvent.setup().click(screen.getByRole('link', { name: 'Back to Settings' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
})

it('needs no login, and shows each gap that is not filled in yet', async () => {
  mockApi({})
  renderApp('/privacy')

  const page = within(await screen.findByRole('main'))
  expect(page.getByRole('heading', { name: 'For how long' })).toBeInTheDocument()
  const gaps = page.queryAllByText(/not decided yet/).map(({ textContent }) => textContent)
  const names = new Set(gaps.map((text) => text.match(/\[(\w+):/)[1]))
  expect([...names].sort()).toEqual(openFacts().sort())
})
