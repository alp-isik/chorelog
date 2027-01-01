// Edit mode and the phone's Back, with the real history of the browser (jsdom).

import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter, useSearchParams } from 'react-router'
import { useState } from 'react'
import { beforeEach, expect, it } from 'vitest'
import { EditBar, EditSwitch } from './EditMode'

// A page with its pick in the address, as on History.
function Page() {
  const [editing, setEditing] = useState(false)
  const [params, setParams] = useSearchParams()
  return (
    <>
      <EditBar editing={editing}>
        <EditSwitch editing={editing} onToggle={() => setEditing((on) => !on)} />
      </EditBar>
      <button type="button" onClick={() => setParams({ person: '2' }, { replace: true })}>
        Mia
      </button>
      <p>{params.get('person') ? 'Logs of Mia' : 'Logs of everyone'}</p>
    </>
  )
}

const stepOfEditMode = (count) =>
  waitFor(() => expect(window.history.state?.sheetStep ?? 0).toBe(count))

// The page before this one is /before.
beforeEach(() => {
  window.history.pushState(null, '', '/before')
  window.history.pushState(null, '', '/history')
  render(
    <BrowserRouter>
      <Page />
    </BrowserRouter>,
  )
})

async function pickInEditMode(user) {
  await user.click(screen.getByRole('button', { name: 'Edit list' }))
  await stepOfEditMode(1)
  await user.click(screen.getByRole('button', { name: 'Mia' }))
  expect(screen.getByText('Logs of Mia')).toBeInTheDocument()
}

it('keeps a pick that was made in edit mode when Back turns it off', async () => {
  await pickInEditMode(userEvent.setup())

  act(() => window.history.back())

  expect(await screen.findByRole('button', { name: 'Edit list' })).toBeInTheDocument()
  await stepOfEditMode(0)
  expect(screen.getByText('Logs of Mia')).toBeInTheDocument()
  expect(window.location.search).toBe('?person=2')
})

it('leaves the page with one Back after a pick in edit mode and "Stop editing"', async () => {
  const user = userEvent.setup()
  await pickInEditMode(user)

  await user.click(screen.getByRole('button', { name: 'Stop editing' }))
  await stepOfEditMode(0)
  // The app takes the step of edit mode away a moment later.
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(screen.getByText('Logs of Mia')).toBeInTheDocument()
  act(() => window.history.back())

  await waitFor(() => expect(window.location.pathname).toBe('/before'))
})
