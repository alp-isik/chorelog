// Stops the second tap of a double tap when the first one changed what is
// under the finger. A tap that closes a sheet, archives a row or opens a page
// takes its button away, and the second tap would land on what is there now:
// another chore, or Undo.
//
// A tap is ignored when it comes soon after the last one, on about the same
// spot, and the button tapped first is gone, or the one under the finger is
// new. A tap anywhere else counts at once: a person who knows the app aims at
// another button within half a second.

const PAUSE_MS = 500
// About the width of a thumb.
const SAME_SPOT_PX = 48
// dialog: the backdrop of a sheet is a tap on the dialog itself.
const CONTROLS = 'button, a, label, input, select, dialog'

// main.jsx starts this once for the whole app. Returns a function that stops it.
export function ignoreSecondTaps() {
  // { control, x, y, at, others }. others: what could be tapped at that moment.
  let lastTap = null

  // A slow answer takes the button away long after the tap. The half second
  // starts then: an impatient second tap often comes at that moment.
  const watcher = new MutationObserver(() => {
    if (!lastTap.control.isConnected) {
      lastTap.at = Date.now()
      watcher.disconnect()
    }
  })

  function isSecondTap(control, event) {
    if (!lastTap || Date.now() - lastTap.at >= PAUSE_MS) {
      return false
    }
    if (Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) > SAME_SPOT_PX) {
      return false
    }
    return !lastTap.control.isConnected || !lastTap.others.has(control)
  }

  function handleClick(event) {
    const control = event.target.closest(CONTROLS)
    // detail is 0 for a click from the keyboard or a screen reader.
    if (!control || event.detail === 0) {
      return
    }
    if (isSecondTap(control, event)) {
      event.preventDefault()
      event.stopPropagation()
      // A third quick tap is ignored too.
      lastTap.at = Date.now()
      return
    }
    lastTap = {
      control,
      x: event.clientX,
      y: event.clientY,
      at: Date.now(),
      others: new Set(document.querySelectorAll(CONTROLS)),
    }
    watcher.observe(document.body, { childList: true, subtree: true })
  }

  // Capture, so it runs before every handler in the app.
  document.addEventListener('click', handleClick, true)
  return () => {
    document.removeEventListener('click', handleClick, true)
    watcher.disconnect()
  }
}
