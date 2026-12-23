// The error of something the person did: [error, setError], like useState. One about a lost
// connection (isLost) goes away by itself when the phone is online again, or when another
// change reached the API. Red words that are not true any more read as a new problem. Not the
// ones of a log: those stay (chores/notLogged.js).
//
// Not when a page only loads again: that can work a moment after the change failed, and the
// person would never see that it did.

import { useEffect, useState } from 'react'

const CHANGE_WORKED = 'chorelog:change-worked'

// request.js calls this after each change that worked.
export function tellChangeWorked() {
  window.dispatchEvent(new Event(CHANGE_WORKED))
}

// The error to show for what apiRequest threw.
export function actionError(error) {
  return { text: error.message, isLost: error.status === 0 }
}

export function useActionError() {
  const [error, setError] = useState(null)
  const isLost = error?.isLost === true

  useEffect(() => {
    if (!isLost) {
      return
    }
    const clear = () => setError(null)
    window.addEventListener('online', clear)
    window.addEventListener(CHANGE_WORKED, clear)
    return () => {
      window.removeEventListener('online', clear)
      window.removeEventListener(CHANGE_WORKED, clear)
    }
  }, [isLost])

  return [error, setError]
}
