// Sets the browser tab's title for a page and gives the ref for its h1.
// After a move to another page, the focus goes to that h1, so a screen
// reader starts on the new page. The first page the app shows keeps the
// browser's own start. The h1 needs tabIndex={-1} to take the focus.

import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'

// firstPageKey: the location key of the first page. A key, not a yes/no
// flag, because React's StrictMode runs each effect twice in development,
// and the second run must skip the focus too.
// movedOn: true after the first move. From then on every page gets the
// focus, also the first page again after Back.
let firstPageKey = null
let movedOn = false

export function usePageTitle(title) {
  const heading = useRef(null)
  const { key } = useLocation()

  useEffect(() => {
    document.title = `${title} - ChoreSync`
  }, [title])

  useEffect(() => {
    if (firstPageKey === null) {
      firstPageKey = key
      return
    }
    if (key === firstPageKey && !movedOn) {
      return
    }
    movedOn = true
    heading.current.focus()
  }, [key])

  return heading
}

// Each test starts the app anew, like a new page load: src/test/setup.js
// calls this after each test.
export function forgetFirstPage() {
  firstPageKey = null
  movedOn = false
}
