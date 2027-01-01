// The log and the undo of one row of the list (useChoreRow), also from the log sheet of the row:
// what is on its way, what Undo can take back, the error, and where the focus goes when the
// button that has it goes away. When the whole row does: useRowGoesAway.

import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest, isNoAnswer } from '../api/request'
import { actionError, useActionError } from '../api/useActionError'
import { loggedName, loggedText } from '../logbook/logMessages'
import { removeLog } from '../logbook/removeLog'
import { keepLateDay } from '../logsheet/lateDay'
import { useMessages, useTellIfGone } from '../messages/messages'
import { useHome } from '../rooms/useHome'
import { useNotLogged } from './notLogged'
import { isOtherHome, isRefusedHere, sendLog } from './sendLog'
import { useRowGoesAway } from './useRowGoesAway'

// After a log or an undo, the check ignores taps in this time, so quick taps send
// one log. An ignored tap starts it again: 10 quick ones can take longer than this.
// Undo is there for a tap that was not meant.
const TAP_PAUSE_MS = 1000

// Returns:
// - logNow(body, { staysOpen }), changeLog(log, body): the answer of the API, or null when it did not work.
//   staysOpen: from a sheet that stays open. changeLog says { isGone: true } when the log is not there any more.
// - undo(log): true when it worked. undoOnCheck: Undo of a small row.
// - notLogged: your log that is on its way or got no answer, or null (notLogged.js).
// - lastLog, forgetLastLog: the log that Undo in the row takes back, or null when its time is up.
// - countdownKey: a new one starts the time of that Undo again.
// - sending, undoing, busy: busy is one of the two. isSendingHere: the log on its way is for this row.
// - error, clearError: why a log was refused, or an undo failed.
// - row, logButton, errorBox: the refs of the row, of the check, and of the place of "Not logged" with
//   "Try again". In a small row, Undo takes the place of the check, and its ref.
// - focusCheck: puts the focus on the check.
//
// isHere(roomIds): is a log of these rooms one of this row? A chore can stand under each bathroom.
// onFocusLost: see useRowGoesAway.
export function useRowLog({
  task,
  user,
  isHere,
  sheetOpen,
  closeSheet,
  onLogged,
  onListChanged,
  onFocusLost,
}) {
  const { showBriefly, showProblem } = useMessages()
  const tellIfGone = useTellIfGone()
  const home = useHome()
  const [error, setError] = useActionError()
  const [lastLog, setLastLog] = useState(null)
  const [undoing, setUndoing] = useState(false)
  const [failedUndos, setFailedUndos] = useState(0)
  const [changes, setChanges] = useState(0)
  const [failedLogs, setFailedLogs] = useState(0)
  const notLogged = useNotLogged(user, task, { sheetOpen, onSaved: handleSavedBefore })
  const isWaiting = notLogged !== null
  const sending = notLogged?.isOnItsWay === true
  const isSendingHere = sending && isHere(notLogged.body.roomIds)
  const busy = sending || undoing
  const row = useRef(null)
  const logButton = useRef(null)
  const errorBox = useRef(null)
  // The time of the last log or undo of this row that worked, also a log that another tab sent.
  const changedAt = useRef(0)
  // The id of the log that was on its way for this row at the last draw, or null.
  const sentId = useRef(null)
  const { keepRefusal, forgetRefusal } = useRowGoesAway(row, task, onFocusLost)

  useEffect(() => {
    if (sentId.current && !isWaiting && !isRefusedHere(sentId.current)) {
      changedAt.current = Date.now()
    }
    sentId.current = isSendingHere ? notLogged.requestId : null
  }, [isSendingHere, isWaiting, notLogged?.requestId])

  // The words of a log that failed come into view. Only in the row that was tapped: the same
  // chore can stand in another place of the list too.
  useEffect(() => {
    if (failedLogs > 0 && !sheetOpen) {
      errorBox.current.scrollIntoView({ block: 'nearest' })
    }
  }, [failedLogs, sheetOpen])

  // The row can be gone: the person went to another page while the log was on its way.
  function focusCheck() {
    logButton.current?.focus({ preventScroll: true })
  }

  function tryAgainHasFocus() {
    return errorBox.current?.contains(document.activeElement) === true
  }

  // Shows Undo for a log, or takes Undo away with null. A focused button that goes away with that gives
  // the focus to the check.
  function showUndoFor(log) {
    const focused = document.activeElement
    flushSync(() => setLastLog(log))
    if (!focused.isConnected) {
      focusCheck()
    }
  }

  // Quick taps are one tap: each one starts the pause again.
  function isTooSoon() {
    if (Date.now() - changedAt.current < TAP_PAUSE_MS) {
      changedAt.current = Date.now()
      return true
    }
    return false
  }

  // Undo in the place of the check: the next quick tap of a log lands on it.
  function undoOnCheck() {
    if (!isTooSoon()) {
      undo(lastLog)
    }
  }

  // The API has the log after all. "Try again" goes away now.
  function handleSavedBefore(answer) {
    if (tryAgainHasFocus()) {
      focusCheck()
    }
    showBriefly(loggedText(answer, user, home))
  }

  // body: {} for one tap (1, now), or what the sheet sends. While a log is not logged, each tap
  // is the second try of that one. Its words stay until the answer is there, so nothing jumps.
  async function logNow(body, { staysOpen = false } = {}) {
    // The pause is for the check. A tap in a sheet right after Undo there is aimed.
    if (busy || (!staysOpen && isTooSoon())) {
      return null
    }

    const isTryAgain = tryAgainHasFocus()
    clearError()
    try {
      const answer = await sendLog(user, task, body)
      if (isTryAgain) {
        leaveTryAgain()
      }
      showUndoFor(answer.completion)
      onLogged(answer)
      return answer
    } catch (logError) {
      showLogError(logError, isTryAgain)
      // The list shows what is true now, such as an option that is gone.
      onListChanged()
      return null
    }
  }

  // Corrects a log of yours that was made just now. body: only what changes.
  async function changeLog(log, body) {
    setError(null)
    try {
      const answer = await apiRequest(`/completions/${log.id}`, { method: 'PATCH', body })
      keepLateDay(user, answer.completion.completedAt)
      setChanges((count) => count + 1)
      showUndoFor(answer.completion)
      onLogged({ ...answer, othersBefore: task.othersToday ?? [] })
      onListChanged()
      return answer
    } catch (changeError) {
      const isGone = changeError.status === 404
      const why = changeError.status === 0 ? ': no connection.' : `. ${changeError.message}`
      // Not like the error of an undo: it stays when the phone is online again, as "Try again" does.
      setError({
        text: isGone
          ? changeError.message
          : `Not changed${why} ${loggedName(log, home)} is still logged.`,
      })
      if (isGone) {
        showUndoFor(null)
      }
      tellIfGone(`Could not change ${loggedName(log, home)}.`, changeError)
      onListChanged()
      return isGone ? { isGone } : null
    }
  }

  // Not when the person went to something else while the log was on its way.
  function leaveTryAgain() {
    if (tryAgainHasFocus() || document.activeElement === document.body) {
      focusCheck()
    }
  }

  function clearError() {
    forgetRefusal()
    setError(null)
  }

  function showLogError(logError, isTryAgain) {
    setFailedLogs((count) => count + 1)
    if (logError.status === 404) {
      // Gone: the row goes away with the next list, so the reason is on top.
      closeSheet()
      showProblem(`Could not log ${task.name}. ${logError.message}`)
      return
    }
    // With no answer, the row says "Not logged" and keeps "Try again".
    if (!isNoAnswer(logError)) {
      if (isTryAgain) {
        leaveTryAgain()
      }
      // A log that waited stays, and says the reason itself.
      const isSaid = isOtherHome(logError) && isWaiting
      setError(isSaid ? null : actionError(logError))
      keepRefusal(`Could not log ${task.name}. ${logError.message}`)
    }
    if (isOtherHome(logError)) {
      home.reload()
    }
    tellIfGone(`Could not log ${task.name}.`, logError)
  }

  // log: the one that was just made, or from the log sheet, your last one of today.
  async function undo(log) {
    if (busy) {
      return false
    }

    setError(null)
    setUndoing(true)
    try {
      showBriefly(await removeLog(log, user, home))
    } catch (undoError) {
      setUndoing(false)
      setError(actionError(undoError))
      // The countdown starts again, so there is time to read the error and try once more.
      setFailedUndos((count) => count + 1)
      tellIfGone(`Could not undo ${task.name}.`, undoError)
      return false
    }
    setUndoing(false)
    changedAt.current = Date.now()
    onListChanged()
    if (lastLog?.id === log.id) {
      showUndoFor(null)
    }
    return true
  }

  return {
    logNow,
    changeLog,
    undo,
    undoOnCheck,
    notLogged,
    lastLog,
    forgetLastLog: () => showUndoFor(null),
    countdownKey: `${lastLog?.id}-${failedUndos}-${changes}`,
    sending,
    isSendingHere,
    undoing,
    busy,
    error,
    clearError,
    row,
    logButton,
    errorBox,
    focusCheck,
  }
}
