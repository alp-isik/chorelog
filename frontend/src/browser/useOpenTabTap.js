// A tap on the tab that is open, or on the logo when Chores is: the page loads again, because
// someone at home may have logged a chore. Taps right after it load nothing.

import { useEffect, useEffectEvent, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { FRESH_MS } from '../api/lastAnswers'

// onTap: loads everything on the page again.
export function useOpenTabTap(onTap) {
  const location = useLocation()
  const navigation = useNavigationType()
  const shown = useRef(location)
  const loadedAt = useRef(0)

  const handleMove = useEffectEvent(() => {
    const last = shown.current
    shown.current = location
    // A pick on the page changes its address too, but in place (REPLACE), and it loads only
    // what it changes. A tap on the tab does that only when the address stays the same.
    const isPick = navigation !== 'PUSH' && last.search !== location.search
    const isSoon = Date.now() - loadedAt.current < FRESH_MS
    if (last.key !== location.key && !isPick && !isSoon) {
      loadedAt.current = Date.now()
      onTap()
    }
  })

  useEffect(() => {
    handleMove()
  }, [location.key])
}
