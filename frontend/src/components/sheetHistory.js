// The phone's Back closes a sheet and stays on the page. While a sheet is
// open, the browser history has one more step for the same address. Back takes
// that step away. When the sheet closes in another way, the app goes back one
// step itself, so the history is as it was.
//
// The router does not see the extra step: it has the same address and the same
// router key. Only one sheet is open at a time.

// Closes the open sheet, or returns true when it stays open. null: no sheet.
let askToClose = null
// The app went back itself, and the browser has not told it yet.
let goingBack = false

// Brings the history in step with the sheet.
function settle() {
  if (goingBack) {
    return
  }
  const hasStep = window.history.state?.sheet === true
  if (askToClose && !hasStep) {
    window.history.pushState({ ...window.history.state, sheet: true }, '')
  }
  if (!askToClose && hasStep) {
    goingBack = true
    window.history.back()
  }
}

function handlePopState() {
  if (goingBack) {
    goingBack = false
    settle()
    return
  }
  // Back with a sheet open. One that stays open gets its step again.
  if (askToClose && !askToClose()) {
    return
  }
  settle()
}

window.addEventListener('popstate', handlePopState)
// After a reload with an open sheet, the step is still there, with no sheet.
settle()

// Sheet calls this when it opens. Returns the function to call when it closes.
export function addSheetStep(onBack) {
  askToClose = onBack
  // Later, not now: React's StrictMode opens, closes and opens a sheet at once.
  queueMicrotask(settle)
  return () => {
    if (askToClose === onBack) {
      askToClose = null
    }
    queueMicrotask(settle)
  }
}
