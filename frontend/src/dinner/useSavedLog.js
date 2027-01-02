// Your log of today, from the answer to it until the list of chores has it too. Without it, a click in
// that moment would not know the log, and make a second one.

import { useState } from 'react'

// chore: a new object after each load of the list. Returns { isKnown, log, keep }. isKnown:
// something was kept since the list loaded. log: null after an undo.
export function useSavedLog(chore) {
  const [saved, setSaved] = useState({ chore, isKnown: false, log: null })
  if (saved.chore !== chore) {
    setSaved({ chore, isKnown: false, log: null })
  }
  return {
    isKnown: saved.isKnown && saved.chore === chore,
    log: saved.log,
    // The list can load again while a log is on its way, so this asks for no chore.
    keep: (log) => setSaved((now) => ({ ...now, isKnown: true, log })),
  }
}
