// The tab title and the focus on the page's h1 after a move to another page.

import { StrictMode } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Link, Route, Routes, useNavigate } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { usePageTitle } from './usePageTitle'

function Page({ title }) {
  const heading = usePageTitle(title)
  const navigate = useNavigate()
  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        {title}
      </h1>
      <Link to="/two">Go to Two</Link>
      <button onClick={() => navigate(-1)}>Back</button>
    </>
  )
}

// StrictMode, like main.jsx: it runs each effect twice in development.
function renderPages() {
  render(
    <StrictMode>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<Page title="One" />} />
          <Route path="/two" element={<Page title="Two" />} />
        </Routes>
      </MemoryRouter>
    </StrictMode>,
  )
  return userEvent.setup()
}

describe('usePageTitle', () => {
  it('leaves the first page alone, and focuses the h1 after each move, also Back to the first page', async () => {
    const user = renderPages()

    expect(screen.getByRole('heading', { name: 'One' })).not.toHaveFocus()
    expect(document.title).toBe('One - ChoreLog')

    await user.click(screen.getByRole('link', { name: 'Go to Two' }))
    expect(screen.getByRole('heading', { name: 'Two' })).toHaveFocus()
    expect(document.title).toBe('Two - ChoreLog')

    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(await screen.findByRole('heading', { name: 'One' })).toHaveFocus()
  })

  it('starts a new page at its top, and leaves the scroll alone on Back', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo')
    const user = renderPages()
    expect(scrollTo).not.toHaveBeenCalled()

    await user.click(screen.getByRole('link', { name: 'Go to Two' }))
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0)
    scrollTo.mockClear()

    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(await screen.findByRole('heading', { name: 'One' })).toHaveFocus()
    expect(scrollTo).not.toHaveBeenCalled()
  })
})
