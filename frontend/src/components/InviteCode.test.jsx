// The invite code and its copy button.

import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InviteCode from './InviteCode'

// jsdom has no clipboard: a stand-in that keeps what was copied, or fails.
let copied = null
let copyFails = false

beforeEach(() => {
  vi.useFakeTimers()
  copied = null
  copyFails = false
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (text) => {
        if (copyFails) {
          throw new Error('Not allowed')
        }
        copied = text
      },
    },
  })
})

afterEach(() => {
  vi.useRealTimers()
  delete navigator.clipboard
})

async function clickCopy() {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Copy the code' }))
  })
}

describe('invite code', () => {
  it('copies the code, says "Copied", and clears it after a few seconds', async () => {
    render(<InviteCode code="ABCD2345" />)

    await clickCopy()
    expect(copied).toBe('ABCD2345')
    expect(screen.getByRole('status')).toHaveTextContent('Copied')

    // "A few seconds": still there after 1, gone after 5.
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.getByRole('status')).toHaveTextContent('Copied')
    act(() => vi.advanceTimersByTime(4000))
    expect(screen.getByRole('status')).toHaveTextContent('')
  })

  it('says to write the code down when copying fails, and keeps saying it', async () => {
    copyFails = true
    render(<InviteCode code="ABCD2345" />)

    await clickCopy()
    act(() => vi.advanceTimersByTime(5000))

    expect(screen.getByRole('status')).toHaveTextContent("Can't copy here. Write the code down.")
  })

  it('shows no copy button where the browser cannot copy', () => {
    delete navigator.clipboard
    render(<InviteCode code="ABCD2345" />)

    expect(screen.getByText('ABCD2345')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Copy the code' })).not.toBeInTheDocument()
  })
})
