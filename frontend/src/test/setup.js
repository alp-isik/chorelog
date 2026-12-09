// Runs before each test file: adds the jest-dom checks, like
// toBeInTheDocument, and resets the page, the stored token and the first
// page after each test.
// jsdom draws no page, so it has no scrollIntoView: a stub that does nothing.

import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { clearToken } from '../api'
import { forgetFirstPage } from '../usePageTitle'

Element.prototype.scrollIntoView = () => {}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  clearToken()
  localStorage.clear()
  vi.unstubAllGlobals()
  forgetFirstPage()
})
