// Runs before each test file: adds the jest-dom checks, like
// toBeInTheDocument, and resets the page, the login, the last answers, the first
// page, the kept places, the failed logs, the last late day and the last period after each test.
// jsdom draws no page, so it has no scrolling and no color setting: stubs that
// do nothing.
// Nor does it size anything, so a ResizeObserver never has something to tell.
// It has no modal dialogs either: showModal and close only open and close
// the dialog (the Sheet).

import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { forgetAnswers } from '../api/lastAnswers'
import { clearLogin } from '../auth/loginMark'
import { forgetPlaces } from '../browser/keptPlace'
import { forgetFirstPage } from '../browser/usePageTitle'
import { forgetNotLogged } from '../chores/sendLog'
import { forgetLateDay } from '../logsheet/lateDay'
import { forgetOpenPeriod } from '../period/period'

// A slow machine, such as the one of GitHub, needs more than the 1 second of the library.
configure({ asyncUtilTimeout: 4000 })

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

afterEach(async () => {
  cleanup()
  // What was open gives its step for Back back a moment later (sheetHistory.js). In the next test, that
  // would be a tap on Back.
  await vi.waitUntil(() => !window.history.state?.sheetStep)
  vi.restoreAllMocks()
  clearLogin()
  forgetAnswers()
  localStorage.clear()
  vi.unstubAllGlobals()
  forgetFirstPage()
  forgetPlaces()
  forgetNotLogged()
  forgetLateDay()
  forgetOpenPeriod()
})
