// The ways out of a sheet: the close button, Escape, a tap outside it and the
// phone's Back, with and without typed text. jsdom has a real history, so Back
// is history.back() here too.

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import Sheet from './Sheet'

function Page() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {open && (
        <Sheet title="Edit Dishes" onClose={() => setOpen(false)}>
          <label>
            Name <input defaultValue="Dishes" />
          </label>
          <button type="button" onClick={() => setOpen(false)}>
            Save
          </button>
        </Sheet>
      )}
    </>
  )
}

// jsdom tells the page about a step back a moment later.
async function goBack() {
  await act(async () => {
    const done = new Promise((resolve) =>
      window.addEventListener('popstate', resolve, { once: true }),
    )
    window.history.back()
    await done
  })
}

const onSheetStep = () => window.history.state?.sheetStep === 1
const sheet = () => screen.queryByRole('dialog')

async function openSheet() {
  const user = userEvent.setup()
  render(<Page />)
  await user.click(screen.getByRole('button', { name: 'Open' }))
  await waitFor(() => expect(onSheetStep()).toBe(true))
  return user
}

const waysOut = [
  ['the close button', (user) => user.click(screen.getByRole('button', { name: 'Close' }))],
  ['Escape', async () => fireEvent(sheet(), new Event('cancel', { cancelable: true }))],
  ['a tap outside it', async () => fireEvent.click(sheet())],
  ['Back', goBack],
]

describe.each(waysOut)('closing a sheet with %s', (_, leave) => {
  it('closes at once when nothing was typed, and the history is as before', async () => {
    const user = await openSheet()

    await leave(user)

    expect(sheet()).not.toBeInTheDocument()
    await waitFor(() => expect(onSheetStep()).toBe(false))
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus()
  })

  it('asks first when text was typed: Cancel keeps it, "Throw away" closes', async () => {
    const user = await openSheet()
    const field = screen.getByLabelText('Name')
    await user.type(field, ' and pans')

    await leave(user)
    expect(screen.getByText('Throw away what you typed?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(field).toHaveValue('Dishes and pans')
    expect(field).toHaveFocus()
    expect(onSheetStep()).toBe(true)

    await leave(user)
    await user.click(screen.getByRole('button', { name: 'Throw away' }))
    expect(sheet()).not.toBeInTheDocument()
    await waitFor(() => expect(onSheetStep()).toBe(false))
  })
})

it('a save closes the sheet without a question, and Back then leaves the page', async () => {
  const user = await openSheet()
  await user.type(screen.getByLabelText('Name'), ' and pans')

  await user.click(screen.getByRole('button', { name: 'Save' }))

  expect(sheet()).not.toBeInTheDocument()
  await waitFor(() => expect(onSheetStep()).toBe(false))
})

it('asks nothing when the text is the same again', async () => {
  const user = await openSheet()
  const field = screen.getByLabelText('Name')
  await user.type(field, '!')
  await user.type(field, '{Backspace}')

  await user.click(screen.getByRole('button', { name: 'Close' }))

  expect(sheet()).not.toBeInTheDocument()
})
