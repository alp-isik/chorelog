// After a tap on a kind of dinner, the log is there already: another day, amount or note goes on it by
// itself, a moment after the last change.

import { useEffect, useEffectEvent } from 'react'
import { checkDetails } from './logInput'

const SAVE_AFTER_MS = 700

// kindLog: what useKindLog returns. where: what useWhere returns. Returns the function that saves
// at once, for a sheet that closes. It does nothing when there is nothing to save.
export function useSaveDetails(chore, details, timeZone, kindLog, where) {
  function saveDetails() {
    const { wish, hasFailed, isClosing } = kindLog
    const isKept = wish !== null && !hasFailed && !isClosing
    if (isKept && wish.details !== details && checkDetails(chore, details, timeZone) === null) {
      kindLog.put({ option: wish.option, details, rooms: where.body(), isLast: false })
    }
  }

  const saveLater = useEffectEvent(saveDetails)
  useEffect(() => {
    const timer = setTimeout(() => saveLater(), SAVE_AFTER_MS)
    return () => clearTimeout(timer)
  }, [details])

  return saveDetails
}
