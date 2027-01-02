// A part of a page that a button opens, like the form behind "Change email". The button
// goes away while the part is open, so after a close the focus goes back to it.
//
// clear() empties the part when it closes. startsOpen: it is open when the page opens. openButton is the
// ref for the button.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'

export function useOpenPart(clear, startsOpen = false) {
  const [isOpen, setIsOpen] = useState(startsOpen)
  const openButton = useRef(null)

  function open() {
    setIsOpen(true)
  }

  // flushSync: the button must be back on the page before it can take the focus.
  function close() {
    flushSync(() => {
      setIsOpen(false)
      clear()
    })
    openButton.current?.focus()
  }

  return { isOpen, open, close, openButton }
}
