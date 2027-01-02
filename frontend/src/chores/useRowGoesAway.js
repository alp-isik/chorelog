// What happens when a row of the list goes away, such as when its chore is gone from the next list: a
// refused log still says why, at the top of the page, and the focus goes on to another row.

import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react'
import { useMessages } from '../messages/messages'
import { useHome } from '../rooms/useHome'

// row: the ref of the row. onFocusLost moves the focus on.
//
// Returns:
// - keepRefusal(text): why the API refused the last log of the row, until the list and the rooms of now
//   are here. They can take the row away, and its error with it.
// - forgetRefusal: the error is gone from the row.
export function useRowGoesAway(row, chore, onFocusLost) {
  const { showProblem } = useMessages()
  const { rooms } = useHome()
  // { text, chore, rooms }, with the list and the rooms of the refusal, or null.
  const refused = useRef(null)
  const hadFocus = useRef(false)

  useEffect(() => {
    if (refused.current && refused.current.chore !== chore && refused.current.rooms !== rooms) {
      refused.current = null
    }
  }, [chore, rooms])

  const handleGone = useEffectEvent(() => {
    if (refused.current) {
      showProblem(refused.current.text)
    }
    if (hadFocus.current && document.activeElement === document.body) {
      onFocusLost()
    }
  })
  useEffect(() => () => handleGone(), [])
  // A layout effect: it runs while the row is still on the page.
  useLayoutEffect(() => {
    const rowNow = row.current
    return () => {
      hadFocus.current = rowNow.contains(document.activeElement)
    }
  }, [row])

  function keepRefusal(text) {
    refused.current = { text, chore, rooms }
  }

  function forgetRefusal() {
    refused.current = null
  }

  return { keepRefusal, forgetRefusal }
}
