// What a page shows when its data did not load: the reason and "Try again".
// title, when given, says first what did not load.
//
// A new try can take 15 seconds. Meanwhile the button says so and keeps the focus, and the
// reason is away, so a screen reader reads it again when the new try fails too. When it
// works, all of this is gone, and the focus goes to the heading of the page or the sheet.

import { useLayoutEffect, useRef, useState } from 'react'

export default function LoadFailed({ error, onRetry, title }) {
  const button = useRef(null)
  // The error of the last try that a tap started again. Each failed try has a new one.
  const [retried, setRetried] = useState(null)
  const loading = retried === error

  useLayoutEffect(() => {
    const element = button.current
    const place = element.closest('dialog, main')
    return () => {
      if (document.activeElement === element) {
        place?.querySelector('h1, h2')?.focus({ preventScroll: true })
      }
    }
  }, [])

  function handleRetry() {
    if (loading) {
      return
    }
    setRetried(error)
    onRetry()
  }

  return (
    <div className="mt-4">
      <p role="alert" className={`font-bold text-danger ${loading ? 'invisible' : ''}`}>
        {title && `${title} `}
        {error.message}
      </p>
      <button
        ref={button}
        type="button"
        onClick={handleRetry}
        aria-disabled={loading}
        className="button-outline mt-3"
      >
        {loading ? 'Loading…' : 'Try again'}
      </button>
    </div>
  )
}
