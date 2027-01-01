// The message at the top of the screen, for the whole app. HouseholdLayout
// draws it, so it is still there when the person goes to another page.

import { createContext, useCallback, useContext } from 'react'
import { useIsGone } from '../browser/useIsGone'

// showBriefly(text): good news, gone after a few seconds. showProblem(text):
// stays until the person closes it. dropProblem(start): takes the problem away that starts with these
// words, when it is not true any more, and leaves every other one. Outside a household, nothing shows.
export const MessageContext = createContext({
  showBriefly() {},
  showProblem() {},
  dropProblem() {},
})

export function useMessages() {
  return useContext(MessageContext)
}

// tellIfGone('Could not save Dishes.', error) says at the top that a save
// failed, when the part that shows its error is gone: the person closed the
// sheet or went to another page.
export function useTellIfGone() {
  const { showProblem } = useMessages()
  const isGone = useIsGone()

  return useCallback(
    (what, error) => {
      if (isGone.current) {
        showProblem(`${what} ${error.message}`)
      }
    },
    [isGone, showProblem],
  )
}
