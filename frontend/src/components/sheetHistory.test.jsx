// A reload of the page while edit mode is on, with the real history of the browser (jsdom).

import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter, useSearchParams } from 'react-router'
import { expect, it, vi } from 'vitest'

// Loads the code again, as a reload does, and gives the page and a function that ends it.
async function openPage() {
  vi.resetModules()
  const listen = vi.spyOn(window, 'addEventListener')
  const { useBackStep, useStepKeepsAddress } = await import('./sheetHistory')
  const listeners = listen.mock.calls.filter(([type]) => type === 'popstate')
  listen.mockRestore()

  function Page({ editing }) {
    const [params, setParams] = useSearchParams()
    useStepKeepsAddress()
    useBackStep(editing, () => {})
    return (
      <button type="button" onClick={() => setParams({ person: '2' }, { replace: true })}>
        {params.get('person') ? 'Logs of Mia' : 'Logs of everyone'}
      </button>
    )
  }

  const open = (editing) =>
    render(
      <BrowserRouter>
        <Page editing={editing} />
      </BrowserRouter>,
    )
  const end = () => {
    for (const [type, listener] of listeners) {
      window.removeEventListener(type, listener)
    }
    cleanup()
  }
  return { open, end }
}

it('keeps a pick that was made in edit mode after a reload', async () => {
  window.history.pushState(null, '', '/before')
  window.history.pushState(null, '', '/history')
  const before = await openPage()
  before.open(true)
  await waitFor(() => expect(window.history.state?.sheetStep).toBe(1))
  await userEvent.click(screen.getByRole('button', { name: 'Logs of everyone' }))
  expect(window.location.search).toBe('?person=2')
  before.end()

  const after = await openPage()
  after.open(false)
  await waitFor(() => expect(window.history.state?.sheetStep).toBeUndefined())
  expect(window.location.search).toBe('?person=2')
  expect(screen.getByText('Logs of Mia')).toBeInTheDocument()

  act(() => window.history.back())
  await waitFor(() => expect(window.location.pathname).toBe('/before'))
  after.end()
})
