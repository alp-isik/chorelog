// The logs that wait for an answer of the API, kept on the phone, so every page and every tab
// has the same ones, also after a reload. sendLog.js sends them.

import { keepOnPhone, readFromPhone } from '../browser/phoneMemory'
import { MAX_QUANTITY } from '../logsheet/logInput'
import { dayKey } from '../time/time'

const ON_PHONE = 'chorelog.notLogged'

// The logs of each person, by chore, the same as on the phone:
// { requestId, body, tappedAt, sentAt, reason }. body: what the person logged. tappedAt: the
// time of the first tap. sentAt: the time of the last try while it is on its way, else null.
// reason: why the last try failed, in the words of the API, or '' for a lost connection. null
// until a try failed.
const waiting = new Map()
const listeners = new Set()

function isTime(value, type) {
  return typeof value === type && !Number.isNaN(new Date(value).getTime())
}

function isBody(body) {
  if (typeof body !== 'object' || body === null) {
    return false
  }
  const { quantity = 1, comment = '', selectedOptionId = 1, roomIds = [], completedAt } = body
  return (
    Number.isInteger(quantity) &&
    quantity >= 1 &&
    quantity <= MAX_QUANTITY &&
    typeof comment === 'string' &&
    Number.isInteger(selectedOptionId) &&
    Array.isArray(roomIds) &&
    roomIds.every(Number.isInteger) &&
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

export function waitingOf(userId) {
  if (!waiting.has(userId)) {
    const onPhone = Object.entries(readFromPhone(ON_PHONE, userId) ?? {})
    waiting.set(userId, Object.fromEntries(onPhone.filter(([, log]) => isLog(log))))
  }
  return waiting.get(userId)
}

// The log of this chore that waits, or null.
export function findWaiting(userId, taskId) {
  return waitingOf(userId)[taskId] ?? null
}

// The day that a waiting log is for: the picked one, or the one of the first tap.
export function dayOfWaiting({ body, tappedAt }, timeZone) {
  return dayKey(new Date(body.completedAt ?? tappedAt), timeZone)
}

function tellListeners() {
  listeners.forEach((listener) => listener())
}

// listener runs after each change. Returns a function that stops it.
export function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function keepWaiting(userId, taskId, log) {
  waiting.set(userId, { ...waitingOf(userId), [taskId]: log })
  // JSON leaves out what is undefined, so a forgotten log is not on the phone any more.
  keepOnPhone(ON_PHONE, userId, waitingOf(userId))
  tellListeners()
}

// Changes only the log with this id, and undefined forgets it. It can be gone by now: another
// tab found out that it is saved.
export function changeWaiting(userId, taskId, requestId, log) {
  if (findWaiting(userId, taskId)?.requestId === requestId) {
    keepWaiting(userId, taskId, log)
  }
}

// Another tab wrote on the phone: read it again.
window.addEventListener('storage', ({ key }) => {
  if (key === ON_PHONE || key === null) {
    waiting.clear()
    tellListeners()
  }
})

// Each test starts the app anew (forgetNotLogged).
export function clearWaitingForTests() {
  waiting.clear()
}
