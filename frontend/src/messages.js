// The message at the top of the screen, for the whole app. HouseholdLayout
// draws it, so it is still there when the person goes to another page.

import { createContext, useCallback, useContext, useEffect, useRef } from 'react'

// showBriefly(text): good news, gone after a few seconds. showProblem(text):
// stays until the person closes it. Outside a household, nothing shows.
export const MessageContext = createContext({ showBriefly() {}, showProblem() {} })

export function useMessages() {
  return useContext(MessageContext)
}

// tellIfGone('Could not save Dishes.', error) says at the top that a save
// failed, when the part that shows its error is gone: the person closed the
// sheet or went to another page.
export function useTellIfGone() {
  const { showProblem } = useMessages()
  const isGone = useRef(false)

  useEffect(() => {
    isGone.current = false
    return () => {
      isGone.current = true
    }
  }, [])

  return useCallback(
    (what, error) => {
      if (isGone.current) {
        showProblem(`${what} ${error.message}`)
      }
    },
    [showProblem],
  )
}
