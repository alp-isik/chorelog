// Runs before each test file: adds the jest-dom checks, like
// toBeInTheDocument, and resets the page and the stored token after each test.
// jsdom draws no page, so it has no scrollIntoView: a stub that does nothing.

import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

Element.prototype.scrollIntoView = () => {}

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})
