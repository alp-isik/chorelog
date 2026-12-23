// Your logs that nobody knows to be saved: on their way to the API, or with no answer from it.
//
// Each log is kept on the phone before it is sent, so every page, every row of the chore and
// every tab knows it, also after a reload. It has a random id (requestId), and each second try
// is this same log with the same id, however late, so it is never there twice. The app never
// sends it by itself.
//
// While a log is on its way, the row is busy and says nothing: the answer can still come. Then
// the API tells if it has the log with that id. Until it has, the row says "Not logged", also
// when the phone is online again: words that go away by themselves read as "logged".

import { useEffect, useEffectEvent, useSyncExternalStore } from 'react'
import { newRequestId } from '../api/postOnce'
import { apiRequest, TIME_LIMIT_MS } from '../api/request'
import { keepOnPhone, readFromPhone } from '../browser/phoneMemory'
import { forDay } from '../logbook/logMessages'
import { MAX_QUANTITY } from '../logsheet/logInput'
import { dayKey, noonIn, today } from '../time/time'

const ON_PHONE = 'chorelog.notLogged'
// The person waits for this one after the time limit of the log itself.
const ASK_LIMIT_MS = 3000
// After this, no page waits for the answer of a log any more.
const ON_ITS_WAY_MS = TIME_LIMIT_MS + ASK_LIMIT_MS

// The logs of each person, by chore, the same as on the phone:
// { requestId, body, tappedAt, sentAt, reason }. body: what the person logged. tappedAt: the
// time of the first tap. sentAt: the time of the last try while it is on its way, else null.
// reason: why the last try failed, in the words of the API, or '' for a lost connection. null
// until a try failed.
const waiting = new Map()
// The ids that this page sends now. It gets the answer itself, so it does not ask for them.
const sendingHere = new Set()
const listeners = new Set()

function isTime(value, type) {
  return typeof value === type && !Number.isNaN(new Date(value).getTime())
}

function isBody(body) {
  if (typeof body !== 'object' || body === null) {
    return false
  }
  const { quantity = 1, comment = '', selectedOptionId = 1, completedAt } = body
  return (
    Number.isInteger(quantity) &&
    quantity >= 1 &&
    quantity <= MAX_QUANTITY &&
    typeof comment === 'string' &&
    Number.isInteger(selectedOptionId) &&
    (completedAt === undefined || isTime(completedAt, 'string'))
  )
}

// Something else can write on the phone too, and a broken log would break the whole page.
function isLog(log) {
  const { requestId, body, tappedAt, sentAt, reason } = log ?? {}
  return (
    typeof requestId === 'string' &&
    isBody(body) &&
    isTime(tappedAt, 'number') &&
    (sentAt === null || isTime(sentAt, 'number')) &&
    (reason === null || typeof reason === 'string')
  )
}

function waitingOf(userId) {
  if (!waiting.has(userId)) {
    const onPhone = Object.entries(readFromPhone(ON_PHONE, userId) ?? {})
    waiting.set(userId, Object.fromEntries(onPhone.filter(([, log]) => isLog(log))))
  }
  return waiting.get(userId)
}

function find(userId, taskId) {
  return waitingOf(userId)[taskId] ?? null
}

function tellListeners() {
  listeners.forEach((listener) => listener())
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function keep(userId, taskId, log) {
  waiting.set(userId, { ...waitingOf(userId), [taskId]: log })
  // JSON leaves out what is undefined.
  keepOnPhone(ON_PHONE, userId, waitingOf(userId))
  tellListeners()
}

// Changes only the log with this id, and undefined forgets it. It can be gone by now: another
// tab found out that it is saved.
function change(userId, taskId, requestId, log) {
  if (find(userId, taskId)?.requestId === requestId) {
    keep(userId, taskId, log)
  }
}

// Another tab wrote on the phone: read it again.
window.addEventListener('storage', ({ key }) => {
  if (key === ON_PHONE || key === null) {
    waiting.clear()
    tellListeners()
  }
})

// The API's answer to the log with this id, or null: it is not saved, or the API can't be asked.
async function findSaved(taskId, requestId) {
  try {
    const answer = await apiRequest(`/tasks/${taskId}/complete/${requestId}`, {
      timeLimit: ASK_LIMIT_MS,
    })
    return answer.completion ? answer : null
  } catch {
    return null
  }
}

// The API's answer to this try. Throws what apiRequest throws, but not when only the answer
// got lost.
async function send(task, { requestId, body, tappedAt, sentAt }) {
  // Not the time of the tap: the clock of the phone can be wrong.
  const secondsAgo = Math.round((sentAt - tappedAt) / 1000)
  const isLate = secondsAgo > 0 && !body.completedAt
  try {
    return await apiRequest(`/tasks/${task.id}/complete`, {
      method: 'POST',
      body: { ...body, ...(isLate && { secondsAgo }), requestId },
    })
  } catch (error) {
    const answer = isNoAnswer(error) ? await findSaved(task.id, requestId) : null
    if (!answer) {
      throw error
    }
    return answer
  }
}

function dayOf({ body, tappedAt }, timeZone) {
  return dayKey(new Date(body.completedAt ?? tappedAt), timeZone)
}

// False for the first try when the person changed something after it.
function isSavedAs(log, completion, timeZone) {
  const { quantity, selectedOptionId, comment } = log.body
  return (
    completion.quantity === (quantity ?? 1) &&
    (completion.option?.id ?? null) === (selectedOptionId ?? null) &&
    (completion.comment ?? null) === (comment ?? null) &&
    dayKey(new Date(completion.completedAt), timeZone) === dayOf(log, timeZone)
  )
}

// The time of the first tap, also when the amount changed after it. Not when that tap was on an
// earlier day and the person picked today after it.
function firstTapOf(before, body, timeZone) {
  const isSame = JSON.stringify(before?.body) === JSON.stringify(body)
  const isOfToday = before && dayKey(new Date(before.tappedAt), timeZone) === today(timeZone)
  return isSame || isOfToday ? before.tappedAt : Date.now()
}

// The log can be saved all the same: only then it stays.
export function isNoAnswer(error) {
  return error.status === 0 || error.status >= 500
}

// Sends a log, and returns the API's answer. While another one waits, it is the second try of
// that one: isFirstTry in the answer says that the API has it as it was before a change.
// Throws what apiRequest throws.
export async function sendLog(user, task, body) {
  const { timeZone } = user.group
  const before = find(user.id, task.id)
  const log = {
    requestId: before?.requestId ?? newRequestId(),
    body,
    tappedAt: firstTapOf(before, body, timeZone),
    sentAt: Date.now(),
    reason: before?.reason ?? null,
  }
  const { requestId } = log
  const update = (changed) => change(user.id, task.id, requestId, changed)

  keep(user.id, task.id, log)
  sendingHere.add(requestId)
  try {
    const answer = await send(task, log)
    update(undefined)
    return {
      ...answer,
      isFirstTry: before !== null && !isSavedAs(log, answer.completion, timeZone),
    }
  } catch (error) {
    if (isNoAnswer(error)) {
      update({ ...log, sentAt: null, reason: error.status === 0 ? '' : error.message })
    } else if (before === null || [400, 403, 404].includes(error.status)) {
      // The API refused it, so it is not saved.
      update(undefined)
    } else {
      // Only this try was refused, such as one too many in a minute: the try before it can
      // still be saved.
      update({ ...before, sentAt: null, reason: before.reason ?? '' })
    }
    throw error
  } finally {
    sendingHere.delete(requestId)
  }
}

// Your log of this chore that waits, or null: { isOnItsWay, text, body, asLog }. text: "Not
// logged", or null before a try failed. body: for "Try again". asLog: the start of the log
// sheet. The API is asked for it when the list loads (task is a new object then), when the
// phone is online, when the sheet of this row closes, and when its time on its way is over.
// The API has it: onSaved(answer) runs.
export function useNotLogged(user, task, { sheetOpen, onSaved }) {
  const log = useSyncExternalStore(subscribe, () => find(user.id, task.id))
  const { timeZone } = user.group
  const sentAt = log?.sentAt ?? null

  // isOver: no answer can come any more, so without the log at the API it is not logged.
  const askIfSaved = useEffectEvent(async (isOver) => {
    if (!log || !mayAsk(log)) {
      return
    }
    const answer = await findSaved(task.id, log.requestId)
    const current = find(user.id, task.id)
    // Another row was first, or there is a new try, or the person has it in the sheet now.
    if (current?.requestId !== log.requestId || current.sentAt !== sentAt || !mayAsk(log)) {
      return
    }
    if (answer) {
      onSaved({ ...answer, isFirstTry: !isSavedAs(log, answer.completion, timeZone) })
      change(user.id, task.id, log.requestId, undefined)
    } else if (isOver) {
      change(user.id, task.id, log.requestId, { ...log, sentAt: null, reason: '' })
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
  const { body, reason } = log
  const day = dayOf(log, timeZone)
  const lateDay = day === today(timeZone) ? undefined : noonIn(day, timeZone).toISOString()
  return {
    isOnItsWay: sentAt !== null,
    text:
      reason === null
        ? null
        : `Not logged${forDay(day, timeZone)}${reason ? `. ${reason}` : ': no connection.'}`,
    body,
    asLog: {
      option: { id: body.selectedOptionId ?? null },
      quantity: body.quantity ?? 1,
      comment: body.comment ?? null,
      completedAt: body.completedAt ?? lateDay,
    },
  }
}

// Not for one that this page sends, and not while a sheet is open: the sheet can hold this
// log. It must not go then: the next tap in the sheet would log it a second time. One that is on
// its way is in no sheet.
function mayAsk({ requestId, sentAt }) {
  const isSheetOpen = document.querySelector('dialog[open]') !== null
  return !sendingHere.has(requestId) && (sentAt !== null || !isSheetOpen)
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

// Each test starts the app anew: src/test/setup.js calls this after each test.
export function forgetNotLogged() {
  waiting.clear()
  sendingHere.clear()
}
