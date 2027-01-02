// The sheet of a room or a floor that another admin took out while it was open.

import { useEffect, useRef } from 'react'
import Sheet from '../components/Sheet'

export default function GoneSheet({ title, onClose, children }) {
  const text = useRef(null)

  // What had the focus is gone.
  useEffect(() => {
    text.current.focus()
  }, [])

  return (
    <Sheet title={title} onClose={onClose}>
      <p ref={text} tabIndex={-1} className="mt-4 text-lg break-words">
        {children}
      </p>
    </Sheet>
  )
}
