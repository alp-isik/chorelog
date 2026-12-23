// An error line. It is always on the page and only its text changes: many
// screen readers miss an alert that comes onto the page with its text
// already in it. A field that failed points at it with its id.
// Empty, it is out of the flow (absolute, no size), so it takes no room
// and adds no gap, but it stays in the accessibility tree: display: none
// would take it out. A new text scrolls into view: the tab bar, the end of a
// sheet or a long list may hide it. Not with comesIntoView={false}, for words that can
// show in several places at once.

import { useEffect, useRef } from 'react'

export default function ErrorMessage({ id, text, comesIntoView = true, className = '' }) {
  const line = useRef(null)

  useEffect(() => {
    if (text && comesIntoView) {
      line.current.scrollIntoView({ block: 'nearest' })
    }
  }, [text, comesIntoView])

  return (
    <p
      ref={line}
      id={id}
      role="alert"
      className={`font-bold text-danger empty:absolute ${className}`}
    >
      {text ?? ''}
    </p>
  )
}
