// The status line: always on the page, so screen readers read each new text.

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import StatusMessage from './StatusMessage'

describe('StatusMessage', () => {
  it('keeps the empty status in the accessibility tree', () => {
    render(<StatusMessage text={null} />)

    const status = screen.getByRole('status')
    expect(status).toBeEmptyDOMElement()
    // jsdom loads no CSS, so check the classes: display: none (Tailwind
    // "hidden") takes the status out of the tree, and it is missed later.
    expect(status.className).not.toMatch(/(^|[\s:])hidden(\s|$)/)
  })

  it('shows the text', () => {
    render(<StatusMessage text="Saved." />)

    expect(screen.getByRole('status')).toHaveTextContent('Saved.')
  })
})
