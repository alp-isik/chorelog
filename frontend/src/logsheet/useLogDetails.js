// The fields of the log sheet beyond one tap: their values, their problem, and if they are open.
// LogDetails draws them.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { focusWrongField } from '../components/focusWrongField'
import { checkDetails, detailsOfLog, pickedDayText } from './logInput'

// start: the log to log again, or nothing. startsOpen: the fields are open from the start.
export function useLogDetails(chore, timeZone, { start, startsOpen }) {
  const [details, setDetails] = useState(() => detailsOfLog(start, timeZone))
  const [open, setOpen] = useState(startsOpen)
  // What checkDetails found at the last tap, or null.
  const [problem, setProblem] = useState(null)
  const part = useRef(null)

  // change({ note: 'x' }) sets only the values it is given. The words at a wrong field go when
  // the person changes it.
  function change(changes) {
    setDetails((current) => ({ ...current, ...changes }))
    if (problem && problem.field in changes) {
      setProblem(null)
    }
  }

  // False when the note or the day has a problem: it shows, with the fields open and the focus
  // in the wrong one.
  function check() {
    const wrong = checkDetails(chore, details, timeZone)
    if (!wrong) {
      setProblem(null)
      return true
    }
    flushSync(() => {
      setProblem(wrong)
      setOpen(true)
    })
    focusWrongField(part.current)
    return false
  }

  function toggle() {
    setOpen((isOpen) => !isOpen)
  }

  // They stay open while something in them is still missing.
  function closeIfFine() {
    if (checkDetails(chore, details, timeZone) === null) {
      setOpen(false)
    }
  }

  const dayText = pickedDayText(details, timeZone)
  return { details, dayText, open, problem, part, change, check, toggle, closeIfFine }
}
