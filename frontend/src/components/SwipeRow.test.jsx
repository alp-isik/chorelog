// The arrows of a row of choices, for a mouse. jsdom draws nothing, so the test says how wide the row is.

import { fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import SwipeRow from './SwipeRow'

function Row() {
  const row = useRef(null)
  return (
    <SwipeRow row={row} picked="a">
      <div>
        <label>
          <input type="radio" /> Kitchen
        </label>
      </div>
    </SwipeRow>
  )
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
})

it('keeps the arrow in its place at the end of the row, pale, until the mouse leaves it', () => {
  render(<Row />)
  const row = document.querySelector('.choice-row')
  const scrollTo = vi.fn()
  Object.defineProperties(row, {
    scrollWidth: { value: 500 },
    clientWidth: { value: 300 },
    scrollLeft: { value: 0, writable: true },
    scrollTo: { value: scrollTo },
  })
  fireEvent.scroll(row)
  const arrow = screen.getByRole('button', { name: 'Show more to the right' })
  fireEvent.click(arrow)
  row.scrollLeft = 200
  fireEvent.scroll(row)

  expect(arrow).not.toHaveClass('invisible')
  expect(arrow).toHaveAttribute('aria-disabled', 'true')
  fireEvent.click(arrow)
  expect(scrollTo).toHaveBeenCalledTimes(1)

  fireEvent.mouseLeave(arrow)
  expect(arrow).toHaveClass('invisible')
})
