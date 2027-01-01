// Runs onLeave when this part goes away, mostly because the person goes to another page. For what was
// typed and not saved. So a part that uses it must not get a new key while it is open.

import { useEffect, useEffectEvent } from 'react'

export function useOnLeave(onLeave) {
  const handleLeave = useEffectEvent(onLeave)
  useEffect(() => () => handleLeave(), [])
}
