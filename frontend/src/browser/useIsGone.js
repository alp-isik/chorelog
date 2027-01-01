// Is this part of the page gone? For an answer that comes late: the person closed the sheet or
// went to another page meanwhile. Read isGone.current after the wait.

import { useEffect, useRef } from 'react'

export function useIsGone() {
  const isGone = useRef(false)

  useEffect(() => {
    // Set here too: in development, React runs each effect twice.
    isGone.current = false
    return () => {
      isGone.current = true
    }
  }, [])

  return isGone
}
