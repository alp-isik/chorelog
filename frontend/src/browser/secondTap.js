// Stops the second tap of a double tap when the first one changed what is
// under the finger. A tap that closes a sheet, archives a row or opens a page
// takes its button away, and one that scrolls the page moves it. The second tap
// would land on what is there now: another chore, or Undo.
//
// A tap is ignored when it comes soon after the last one, on about the same spot, on
// another button than that one, and what is under the finger changed: the first button
// is not there any more, or this one is new. A tap anywhere else counts at once, and so
// does a tap on the button beside it when nothing moved: a person who knows the app aims
// at the next button within half a second.

// From tap to tap. A phone takes two taps up to 0.3 s apart for a double tap, and a finger is
// down for about 0.05 s. A tap that comes later is aimed.
const PAUSE_MS = 350
// About the width of a thumb.
const SAME_SPOT_PX = 48
// dialog: the backdrop of a sheet is a tap on the dialog itself.
const CONTROLS = 'button, a, label, input, select, dialog'

// The control that a tap on this element is for, or undefined. A label stands for its field:
// the browser sends one more click to that.
function controlOf(element) {
  const found = element?.closest(CONTROLS)
  return found?.control ?? found
}

// main.jsx starts this once for the whole app. Returns a function that stops it.
export function ignoreSecondTaps() {
  // { control, x, y, at, others }. others: what could be tapped at that moment.
  let lastTap = null

  function isUnderFinger({ control, x, y }) {
    return controlOf(document.elementFromPoint(x, y)) === control
  }

  // A slow answer changes the page long after the tap. The pause starts then: an
  // impatient second tap often comes at that moment.
  function restartIfChanged() {
    if (!isUnderFinger(lastTap)) {
      lastTap.at = Date.now()
      stopWatching()
    }
  }
  const watcher = new MutationObserver(restartIfChanged)

  function watch() {
    watcher.observe(document.body, { childList: true, subtree: true })
    // Capture: the scroll of a list in a sheet does not come up to the document.
    document.addEventListener('scroll', restartIfChanged, { capture: true, passive: true })
  }

  function stopWatching() {
    watcher.disconnect()
    document.removeEventListener('scroll', restartIfChanged, { capture: true })
  }

  // The person scrolls: the next tap is aimed at what came under the finger.
  function handleOwnScroll() {
    stopWatching()
    lastTap = null
  }

  function isSecondTap(control, event) {
    if (!lastTap || Date.now() - lastTap.at >= PAUSE_MS || control === lastTap.control) {
      return false
    }
    if (Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) > SAME_SPOT_PX) {
      return false
    }
    return !lastTap.others.has(control) || !isUnderFinger(lastTap)
  }

  function handleClick(event) {
    const control = controlOf(event.target)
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
    watch()
  }

  // Capture, so it runs before every handler in the app.
  document.addEventListener('click', handleClick, true)
  // A finger that starts to scroll cancels its pointer. A mouse has its wheel.
  document.addEventListener('pointercancel', handleOwnScroll, true)
  document.addEventListener('wheel', handleOwnScroll, { capture: true, passive: true })
  return () => {
    stopWatching()
    document.removeEventListener('click', handleClick, true)
    document.removeEventListener('pointercancel', handleOwnScroll, true)
    document.removeEventListener('wheel', handleOwnScroll, true)
  }
}
