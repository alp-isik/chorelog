// The invite code and its copy button.

import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InviteCode from './InviteCode'

// jsdom has no clipboard: a stand-in that keeps what was copied.
let copied = null

beforeEach(() => {
  vi.useFakeTimers()
  copied = null
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (text) => {
        copied = text
      },
    },
  })
})

afterEach(() => {
  vi.useRealTimers()
  delete navigator.clipboard
})

describe('invite code', () => {
  it('copies the code, says "Copied", and goes back after a few seconds', async () => {
    render(<InviteCode code="ABCD2345" />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy the code' }))
    })
    expect(copied).toBe('ABCD2345')
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument()

    // "A few seconds": still there after 1, gone after 5.
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(4000))
    expect(screen.getByRole('button', { name: 'Copy the code' })).toBeInTheDocument()
  })
})
