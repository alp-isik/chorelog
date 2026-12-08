// Runs before each test file: adds the jest-dom checks, like
// toBeInTheDocument, and resets the page and the stored token after each test.

import * as domMatchers from '@testing-library/jest-dom/matchers'
import { cleanup } from '@testing-library/react'
import { afterEach, expect, vi } from 'vitest'

// Not '@testing-library/jest-dom/vitest': with Vitest 5 that import makes
// every afterEach in this file fail with "failed to find the current suite".
expect.extend(domMatchers)

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})
