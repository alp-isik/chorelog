// Your log of today, from the answer to it until the list of chores has it too. Without it, a click in
// that moment would not know the log, and make a second one.

import { useState } from 'react'

// task: the chore, a new object after each load of the list. Returns { isKnown, log, keep }. isKnown:
// something was kept since the list loaded. log: null after an undo.
export function useSavedLog(task) {
  const [saved, setSaved] = useState({ task, isKnown: false, log: null })
  if (saved.task !== task) {
    setSaved({ task, isKnown: false, log: null })
  }
  return {
    isKnown: saved.isKnown && saved.task === task,
    log: saved.log,
    // The list can load again while a log is on its way, so this asks for no task.
    keep: (log) => setSaved((now) => ({ ...now, isKnown: true, log })),
  }
}
