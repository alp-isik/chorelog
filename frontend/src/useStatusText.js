// The text of a status line (StatusMessage). showBriefly clears it after a
// few seconds, for good news like "Copied". show keeps it, for a problem
// the person must read.

import { useEffect, useState } from 'react'

const BRIEF_MS = 3000

export function useStatusText() {
  // A new object each time, so the same text again starts a new timer.
  const [status, setStatus] = useState({ text: null, brief: false })

  useEffect(() => {
    if (!status.brief) {
      return
    }
    const timer = setTimeout(() => setStatus({ text: null, brief: false }), BRIEF_MS)
    return () => clearTimeout(timer)
  }, [status])

  return {
    text: status.text,
    show: (text) => setStatus({ text, brief: false }),
    showBriefly: (text) => setStatus({ text, brief: true }),
  }
}
