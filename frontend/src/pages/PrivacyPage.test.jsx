// The privacy page, and what of it is still open.

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { markLogin } from '../api/request'
import { openFacts } from '../privacy/privacyFacts'
import { alpInFlat, mockApi, renderApp } from '../test/helpers'

const LINK = 'What ChoreLog stores about you'

it('opens in a new tab from "Make an account", so nothing typed there is lost', async () => {
  mockApi({})
  renderApp('/register')

  const link = await screen.findByRole('link', { name: LINK })
  expect(link).toHaveAttribute('href', '/privacy')
  expect(link).toHaveAttribute('target', '_blank')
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
