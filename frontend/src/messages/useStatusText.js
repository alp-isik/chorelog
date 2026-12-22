// The text of a status line (StatusMessage). showBriefly clears it after a
// few seconds, for good news like "Copied". show keeps it, for a problem
// the person must read.

import { useCallback, useEffect, useState } from 'react'

const BRIEF_MS = 3000
// A longer text stays longer: about 12 letters a second.
const LETTER_MS = 80

export function useStatusText() {
  // A new object each time, so the same text again starts a new timer.
  const [status, setStatus] = useState({ text: null, brief: false })

  useEffect(() => {
    if (!status.brief) {
      return
    }
    const time = Math.max(BRIEF_MS, status.text.length * LETTER_MS)
    const timer = setTimeout(() => setStatus({ text: null, brief: false }), time)
    return () => clearTimeout(timer)
  }, [status])

  const show = useCallback((text) => setStatus({ text, brief: false }), [])
  const showBriefly = useCallback((text) => setStatus({ text, brief: true }), [])
  return { text: status.text, show, showBriefly }
}
