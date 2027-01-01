// Stops the second tap of a double tap when the first one changed what is
// under the finger. A tap that closes a sheet, archives a row or opens a page
// takes its button away, and one that scrolls the page moves it. The second tap
// would land on what is there now: another chore, or Undo.
//
// A tap is ignored when it comes soon after the last one, on about the same spot, on
// another button than that one, and what is under the finger changed: the first button
// is not there any more, or this one is new. So is a second tap on the same button when its
// words changed: "Archive" is "Bring back" then. A tap anywhere else counts at once, and so
// does a tap on the button beside it that was in sight there before: a person who knows the app
// aims at the next button within half a second, also when the first one turned into Undo.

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

function wordsOf(control) {
  return control.getAttribute('aria-label') ?? control.textContent
}

// The point of a box that is closest to the finger.
function closestPoint(box, { x, y }) {
  return {
    x: Math.min(Math.max(x, box.left), box.right - 1),
    y: Math.min(Math.max(y, box.top), box.bottom - 1),
  }
}

// The controls that a second tap could reach, each with its place. Not one that something covers:
// behind a sheet, the page has buttons too.
function placesNear(finger, controls) {
  const places = new Map()
  for (const control of controls) {
    const box = control.getBoundingClientRect()
    const { x, y } = closestPoint(box, finger)
    const isNear = Math.hypot(x - finger.x, y - finger.y) <= SAME_SPOT_PX
    if (isNear && controlOf(document.elementFromPoint(x, y)) === control) {
      places.set(control, box)
    }
  }
  return places
}

// main.jsx starts this once for the whole app. Returns a function that stops it.
export function ignoreSecondTaps() {
  // { control, words, x, y, at, others, places }. others: what was on the page at that moment.
  // places: where the ones near the finger stood.
  let lastTap = null

  function isUnderFinger({ control, x, y }) {
    return controlOf(document.elementFromPoint(x, y)) === control
  }

  function hasNewWords({ control, words }) {
    return wordsOf(control) !== words
  }

  // Was it in sight at this place when the last tap came?
  function wasThere(control) {
    const before = lastTap.places.get(control)
    const { left, top } = control.getBoundingClientRect()
    return before !== undefined && Math.hypot(left - before.left, top - before.top) <= 1
  }

  // A slow answer changes the page long after the tap. The pause starts then: an
  // impatient second tap often comes at that moment.
  function restartIfChanged() {
    if (!isUnderFinger(lastTap) || hasNewWords(lastTap)) {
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
    if (!lastTap || Date.now() - lastTap.at >= PAUSE_MS) {
      return false
    }
    if (Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) > SAME_SPOT_PX) {
      return false
    }
    if (control === lastTap.control) {
      return hasNewWords(lastTap)
    }
    return !lastTap.others.has(control) || (!isUnderFinger(lastTap) && !wasThere(control))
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
    const finger = { x: event.clientX, y: event.clientY }
    const others = new Set(document.querySelectorAll(CONTROLS))
    lastTap = {
      control,
      words: wordsOf(control),
      ...finger,
      at: Date.now(),
      others,
      places: placesNear(finger, others),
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
