// The error line: always on the page, so screen readers read each new text.

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ErrorMessage from './ErrorMessage'

describe('ErrorMessage', () => {
  it('keeps the empty alert in the accessibility tree', () => {
    render(<ErrorMessage text={null} />)

    const alert = screen.getByRole('alert')
    expect(alert).toBeEmptyDOMElement()
    // jsdom loads no CSS, so check the classes: display: none (Tailwind
    // "hidden") takes the alert out of the tree, and it is missed later.
    expect(alert.className).not.toMatch(/(^|[\s:])hidden(\s|$)/)
  })

  it('shows the text', () => {
    render(<ErrorMessage text="Wrong code." />)

    expect(screen.getByRole('alert')).toHaveTextContent('Wrong code.')
  })
})
