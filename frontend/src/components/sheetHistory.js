// The phone's Back closes what is open on the page: a sheet, a search or edit mode. Without this, it
// would leave the page.
//
// - A sheet opens: the browser history gets one more step, with the same address. So does each
//   step inside a sheet (a kind in the log sheet), an open search and edit mode.
// - The person taps Back: the browser takes that step away and sends "popstate". The sheet
//   closes, or it stays open to ask first, and then it gets its step again.
// - A sheet closes in another way, like a save: the app goes back itself, so the next Back
//   leaves the page.
// - A step back stays on the same page, so the browser must not scroll to where the page was when the
//   step was made (scrollRestoration). On the way back from another page it still does.
// - A pick in edit mode changes the address, such as a person on History. Only the step on top gets the
//   new one, so the app gives it to the page under it on the way back.
//
// The router does not see the extra steps: they have the same address and the same router key.
// The state of each one holds its number (sheetStep), from 1, and the address that a pick gave it
// (newAddress), as a reload empties the variables here.

import { useEffect, useEffectEvent } from 'react'
import { useLocation } from 'react-router'

// One function for each open step, the last one on top: what Back does there. It returns true
// when the step stays open.
let openSteps = []
// The app went back itself, and its "popstate" did not come yet.
let goingBack = false
// The state of the step on top, or null when the page has none.
let topStep = null
// What a pick in the address put in the place of the step on top: { url, state }, or null.
let newAddress = window.history.state?.newAddress ?? null

function stepsInHistory() {
  return window.history.state?.sheetStep ?? 0
}

function noteTopStep() {
  topStep = stepsInHistory() > 0 ? window.history.state : null
}

// Gives the history as many extra steps as there are open steps.
function settle() {
  if (goingBack) {
    return
  }
  while (stepsInHistory() < openSteps.length) {
    // For the way back to here. The new step starts with the same setting, so it gets its own again.
    window.history.scrollRestoration = 'manual'
    const state = { ...window.history.state, sheetStep: stepsInHistory() + 1 }
    window.history.pushState(state, '')
    window.history.scrollRestoration = 'auto'
  }
  noteTopStep()
  if (stepsInHistory() > openSteps.length) {
    goingBack = true
    window.history.go(openSteps.length - stepsInHistory())
  }
}

// The router put another address in the place of the step on top, and its number is lost. idx: the place
// of a page in the history of the router. Another page has another one.
function keepNewAddress() {
  const { state } = window.history
  if (topStep && stepsInHistory() === 0 && state?.idx === topStep.idx) {
    newAddress = { url: window.location.href, state }
    window.history.replaceState({ ...state, sheetStep: topStep.sheetStep, newAddress }, '')
    noteTopStep()
  }
}

// On the way back from the step on top, before the router reads the address.
function giveNewAddress() {
  const sheetStep = stepsInHistory()
  if (newAddress && window.history.state?.idx === newAddress.state.idx) {
    const state =
      sheetStep === 0 ? newAddress.state : { ...newAddress.state, sheetStep, newAddress }
    window.history.replaceState(state, '', newAddress.url)
  }
  if (sheetStep === 0) {
    newAddress = null
  }
}

function handlePopState() {
  window.history.scrollRestoration = 'auto'
  giveNewAddress()
  noteTopStep()
  if (goingBack) {
    goingBack = false
    settle()
    return
  }
  const closeLastStep = openSteps.at(-1)
  if (!closeLastStep) {
    settle()
    return
  }
  const staysOpen = closeLastStep()
  // Not after a close: the step is in openSteps until React takes the sheet off the page, so
  // the history would get it again.
  if (staysOpen) {
    settle()
  }
}

window.addEventListener('popstate', handlePopState)
// After a reload with an open sheet, the steps are still there, with no sheet.
settle()

// A sheet calls this when it opens. Returns the function to call when it closes, in any way.
export function addSheetStep(onBack) {
  openSteps.push(onBack)
  // Later, not now: React's StrictMode opens, closes and opens a sheet at once.
  queueMicrotask(settle)
  return () => {
    openSteps = openSteps.filter((step) => step !== onBack)
    queueMicrotask(settle)
  }
}

// For what opens in the page or in a sheet: while isOpen, Back runs onBack, which closes it.
export function useBackStep(isOpen, onBack) {
  const handleBack = useEffectEvent(onBack)
  useEffect(() => {
    if (!isOpen) {
      return
    }
    return addSheetStep(() => {
      handleBack()
      return false
    })
  }, [isOpen])
}

// For a page where a pick can change the address while a step is open.
export function useStepKeepsAddress() {
  const location = useLocation()
  useEffect(keepNewAddress, [location])
}
