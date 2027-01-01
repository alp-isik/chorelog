// Brings what was added just now into view, with the focus on it: the list goes by the names, so
// it can stand far from the form. onShown runs after it, so that happens once.

import { useEffect, useEffectEvent } from 'react'

// isNew: this one was added just now. element: the ref of what gets the focus.
export function useNewInView(isNew, element, onShown) {
  const show = useEffectEvent(() => {
    element.current.focus({ preventScroll: true })
    element.current.scrollIntoView({ block: 'center' })
    onShown()
  })

  useEffect(() => {
    if (isNew) {
      show()
    }
  }, [isNew])
}
