// What the app shows of your logs that nobody knows to be saved: on their way to the API, or
// with no answer from it. sendLog.js sends them.
//
// While a log is on its way, the row is busy and says nothing: the answer can still come. Then
// the API tells if it has the log with that id. Until it has, the row says "Not logged", also
// when the phone is online again: words that go away by themselves read as "logged".

import { useEffect, useEffectEvent, useSyncExternalStore } from 'react'
import { TIME_LIMIT_MS } from '../api/request'
import { forDay, noonIn, today } from '../time/time'
import { ASK_LIMIT_MS, findSaved, isSavedAs, isSentHere } from './sendLog'
import { changeWaiting, dayOfWaiting, findWaiting, subscribe, waitingOf } from './waitingLogs'

// After this, no page waits for the answer of a log any more.
const ON_ITS_WAY_MS = TIME_LIMIT_MS + ASK_LIMIT_MS

// Your log of this chore that waits, or null: { requestId, isOnItsWay, text, body, asLog }. text: "Not
// logged", or null before a try failed. body: for "Try again". asLog: the start of the log
// sheet. The API is asked for it when the list loads (task is a new object then), when the
// phone is online, when the sheet of this row closes, and when its time on its way is over.
// The API has it: onSaved(answer) runs.
export function useNotLogged(user, task, { sheetOpen, onSaved }) {
  const log = useSyncExternalStore(subscribe, () => findWaiting(user.id, task.id))
  const { timeZone } = user.group
  const sentAt = log?.sentAt ?? null

  // isOver: no answer can come any more, so without the log at the API it is not logged.
  const askIfSaved = useEffectEvent(async (isOver) => {
    if (!log || !mayAsk(log)) {
      return
    }
    const answer = await findSaved(task.id, log.requestId)
    const current = findWaiting(user.id, task.id)
    // Another row was first, or there is a new try, or the person has it in the sheet now.
    if (current?.requestId !== log.requestId || current.sentAt !== sentAt || !mayAsk(log)) {
      return
    }
    if (answer) {
      onSaved({
        ...answer,
        isOlderTry: !isSavedAs(log, answer.completion, timeZone),
        othersBefore: task.othersToday ?? [],
      })
      changeWaiting(user.id, task.id, log.requestId, undefined)
    } else if (isOver) {
      changeWaiting(user.id, task.id, log.requestId, { ...log, sentAt: null, reason: '' })
    }
  })

  useEffect(() => {
    askIfSaved(false)
    const handleOnline = () => askIfSaved(false)
    window.addEventListener('online', handleOnline)
    return () => window.removeEventListener('online', handleOnline)
  }, [task, sheetOpen])

  useEffect(() => {
    if (sentAt === null) {
      return
    }
    const timeLeft = sentAt + ON_ITS_WAY_MS - Date.now()
    // More than all of it: the clock of the phone was set back.
    const timer = setTimeout(() => askIfSaved(true), timeLeft > ON_ITS_WAY_MS ? 0 : timeLeft)
    return () => clearTimeout(timer)
  }, [sentAt])

  if (!log) {
    return null
  }
  return {
    requestId: log.requestId,
    isOnItsWay: sentAt !== null,
    text: notLoggedText(log, timeZone),
    body: log.body,
    asLog: asLog(log, timeZone),
  }
}

// Not for one that this page sends, and not while a sheet is open: the sheet can hold this
// log. It must not go then: the next tap in the sheet would log it a second time. One that is on
// its way is in no sheet.
function mayAsk({ requestId, sentAt }) {
  const isSheetOpen = document.querySelector('dialog[open]') !== null
  return !isSentHere(requestId) && (sentAt !== null || !isSheetOpen)
}

// "Not logged for yesterday: no connection."
function notLoggedText(log, timeZone) {
  if (log.reason === null) {
    return null
  }
  const why = log.reason === '' ? ': no connection.' : `. ${log.reason}`
  return `Not logged${forDay(dayOfWaiting(log, timeZone), timeZone)}${why}`
}

// The waiting log in the shape of a saved one.
function asLog(log, timeZone) {
  const { selectedOptionId = null, quantity = 1, comment = null, roomIds = [] } = log.body
  const day = dayOfWaiting(log, timeZone)
  // A log for "now" from an earlier day is for that day.
  const lateDay = day === today(timeZone) ? undefined : noonIn(day, timeZone).toISOString()
  return {
    option: { id: selectedOptionId },
    rooms: roomIds.map((id) => ({ id })),
    quantity,
    comment,
    completedAt: log.body.completedAt ?? lateDay,
  }
}

// Runs onEnd when a log does not wait any more: it is saved, or the API refused it. Also for one
// that another tab sent, or this one before the page opened: then nobody else tells the page.
export function useLogEnd(userId, onEnd) {
  const handleEnd = useEffectEvent(onEnd)
  useEffect(() => {
    let before = waitingOf(userId)
    return subscribe(() => {
      const now = waitingOf(userId)
      const hasEnded = Object.keys(before).some(
        (taskId) => before[taskId] && before[taskId].requestId !== now[taskId]?.requestId,
      )
      before = now
      if (hasEnded) {
        handleEnd()
      }
    })
  }, [userId])
}
