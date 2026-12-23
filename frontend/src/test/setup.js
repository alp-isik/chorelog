// Runs before each test file: adds the jest-dom checks, like
// toBeInTheDocument, and resets the page, the stored token, the first page, the
// kept places and the failed logs after each test.
// jsdom draws no page, so it has no scrolling and no color setting: stubs that
// do nothing.
// Nor does it size anything, so a ResizeObserver never has something to tell.
// It has no modal dialogs either: showModal and close only open and close
// the dialog (the Sheet).

import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { clearToken } from '../api/request'
import { forgetPlaces } from '../browser/keptPlace'
import { forgetFirstPage } from '../browser/usePageTitle'
import { forgetNotLogged } from '../chores/notLogged'

Element.prototype.scrollIntoView = () => {}
Element.prototype.scrollTo = () => {}
window.scrollTo = () => {}
window.scrollBy = () => {}
window.ResizeObserver = class {
  observe() {}
  disconnect() {}
}
window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true
}
HTMLDialogElement.prototype.close = function close() {
  this.open = false
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  clearToken()
  localStorage.clear()
  vi.unstubAllGlobals()
  forgetFirstPage()
  forgetPlaces()
  forgetNotLogged()
})
