// A tap on the tab that is open, or on the logo when Chores is: the page loads again, because
// someone at home may have logged a chore.

import { useEffect, useEffectEvent, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

// onTap: loads everything on the page again.
export function useOpenTabTap(onTap) {
  const location = useLocation()
  const navigation = useNavigationType()
  const shown = useRef(location)

  const handleMove = useEffectEvent(() => {
    const last = shown.current
    shown.current = location
    // A pick on the page changes its address too, but in place (REPLACE), and it loads only
    // what it changes. A tap on the tab does that only when the address stays the same.
    const isPick = navigation !== 'PUSH' && last.search !== location.search
    if (last.key !== location.key && !isPick) {
      onTap()
    }
  })

  useEffect(() => {
    handleMove()
  }, [location.key])
}
