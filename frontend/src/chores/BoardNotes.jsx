// The notes at the right of Chores on a wide window, with the cat on top. They stay in sight while the
// list scrolls. Higher than the window, they scroll until their end shows, and stay there.

import { useLayoutEffect, useRef } from 'react'
import './board.css'

export default function BoardNotes({ art, children }) {
  const notes = useRef(null)

  useLayoutEffect(() => {
    const element = notes.current
    const observer = new ResizeObserver(() =>
      element.style.setProperty('--notes-height', `${element.offsetHeight}px`),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <aside ref={notes} aria-label="Notes" className="board-notes">
      <div className="board-cat">{art}</div>
      {children}
    </aside>
  )
}
