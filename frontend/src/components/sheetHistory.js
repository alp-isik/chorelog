// The phone's Back closes a sheet and stays on the page. Each open sheet, and each
// step inside one (a kind in the log sheet), has one more step in the browser history,
// for the same address. Back takes away the last one. When a sheet closes in another
// way, the app goes back itself, so the history is as it was.
//
// The router does not see the extra steps: they have the same address and the same
// router key. The state of each one holds its number (sheetStep), from 1.

// What Back does for each open step, the last one on top. A function returns true
// when its step stays, to ask first.
let openSteps = []
// The app went back itself, and the browser has not told it yet.
let goingBack = false

function stepsInHistory() {
  return window.history.state?.sheetStep ?? 0
}

// Brings the history in step with the sheets.
function settle() {
  if (goingBack) {
    return
  }
  while (stepsInHistory() < openSteps.length) {
    const state = { ...window.history.state, sheet: true, sheetStep: stepsInHistory() + 1 }
    window.history.pushState(state, '')
  }
  if (stepsInHistory() > openSteps.length) {
    goingBack = true
    window.history.go(openSteps.length - stepsInHistory())
  }
}

function handlePopState() {
  if (goingBack) {
    goingBack = false
    settle()
    return
  }
  // Back with a sheet open. One that stays open gets its step again.
  const goBack = openSteps.at(-1)
  if (goBack && !goBack()) {
    return
  }
  settle()
}

window.addEventListener('popstate', handlePopState)
// After a reload with an open sheet, the steps are still there, with no sheet.
settle()

// A sheet calls this when it opens, and for each step inside it. Returns the function
// to call when that closes.
export function addSheetStep(onBack) {
  openSteps.push(onBack)
  // Later, not now: React's StrictMode opens, closes and opens a sheet at once.
  queueMicrotask(settle)
  return () => {
    openSteps = openSteps.filter((step) => step !== onBack)
    queueMicrotask(settle)
  }
}
