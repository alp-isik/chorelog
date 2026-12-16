// A button that copies a text. "Copied" turns back into the label after a
// few seconds. It shows only where the browser can copy.

import { useEffect, useState } from 'react'

const COPIED_SHOWS_MS = 3000

export default function CopyButton({ text, label, failedLabel, className = '' }) {
  // 'idle', 'copied' or 'failed'
  const [copyStatus, setCopyStatus] = useState('idle')
  // The clipboard works only on https or localhost, not on a phone that
  // opens the dev server by its network address.
  const canCopy = Boolean(navigator.clipboard)
  const labels = { idle: label, copied: 'Copied', failed: failedLabel }

  useEffect(() => {
    if (copyStatus !== 'copied') {
      return
    }
    const timer = setTimeout(() => setCopyStatus('idle'), COPIED_SHOWS_MS)
    return () => clearTimeout(timer)
  }, [copyStatus])

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('failed')
    }
  }

  if (!canCopy) {
    return null
  }
  return (
    <button type="button" onClick={handleCopy} className={`button-outline ${className}`}>
      {labels[copyStatus]}
    </button>
  )
}
