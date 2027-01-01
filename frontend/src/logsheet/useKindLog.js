// The log that a tap on a kind of dinner saved, while its sheet is open. The sheet has one log: a dish,
// another kind, another day, an amount or a note after that tap corrects it, and never makes a second one.
//
// The changes go one after the other. What is tapped before an answer came waits here, and only the
// newest of it is sent.

import { useEffect, useRef, useState } from 'react'
import { detailsBody } from './logInput'

// The body that logs a wish. wish: { option, details, rooms, isLast }, option null for a log without a name.
function newBody({ option, details, rooms }, timeZone) {
  return {
    ...detailsBody(details, timeZone),
    ...rooms,
    ...(option && { selectedOptionId: option.id }),
  }
}

// The body that makes the log what the wish says. A log of today keeps its time: null means now.
function changeBody({ option, details }, log, timeZone) {
  const body = detailsBody({ ...details, loggedAt: log.completedAt }, timeZone)
  return {
    quantity: body.quantity,
    comment: body.comment ?? null,
    completedAt: body.completedAt ?? null,
    selectedOptionId: option?.id ?? null,
  }
}

// onLog(body, { staysOpen }) and onChangeLog(log, body) return the answer of the API, or null after an error.
// onChangeLog returns { isGone: true } for a log that somebody removed.
// onDone: a last wish is saved, so the sheet can close.
//
// Returns:
// - log: the saved one, or null. wish: the last one that was sent or waits, or null before the first tap.
// - isSaving, isClosing: one is on its way, and it is the last one.
// - hasFailed: the last wish is not saved.
// - put(wish), forget.
export function useKindLog({ timeZone, onLog, onChangeLog, onDone }) {
  const [state, setState] = useState({ log: null, wish: null, isSaving: false, hasFailed: false })
  // The same, for a tap that comes while an answer is on its way.
  const now = useRef(state)
  const isOpen = useRef(false)
  useEffect(() => {
    isOpen.current = true
    return () => {
      isOpen.current = false
    }
  }, [])

  function change(changes) {
    now.current = { ...now.current, ...changes }
    setState(now.current)
  }

  async function send(wish) {
    const { log } = now.current
    if (log) {
      return onChangeLog(log, changeBody(wish, log, timeZone))
    }
    const answer = await onLog(newBody(wish, timeZone), { staysOpen: true })
    // The try before this one was saved after all, as it was then.
    if (answer?.isOlderTry) {
      change({ log: answer.completion })
      return onChangeLog(answer.completion, changeBody(wish, answer.completion, timeZone))
    }
    return answer
  }

  async function put(wish) {
    const wasSaving = now.current.isSaving
    change({ wish, isSaving: true, hasFailed: false })
    if (wasSaving) {
      return
    }
    let sent
    let answer
    do {
      sent = now.current.wish
      answer = await send(sent)
      if (answer) {
        change({ log: answer.isGone ? null : answer.completion })
      }
    } while (sent !== now.current.wish)
    const isSaved = Boolean(answer?.completion)
    change({ isSaving: false, hasFailed: !isSaved })
    if (isSaved && sent.isLast && isOpen.current) {
      onDone()
    }
  }

  function forget() {
    change({ log: null, wish: null, hasFailed: false })
  }

  return { ...state, isClosing: state.isSaving && state.wish.isLast, put, forget }
}
