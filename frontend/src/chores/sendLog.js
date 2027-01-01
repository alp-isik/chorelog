// Sends a log to the API, so that it is never lost and never there twice.
//
// It is kept on the phone before it is sent (waitingLogs.js), so every page, every row of the
// chore and every tab knows it, also after a reload. It has a random id (requestId), and each
// second try is this same log with the same id, however late. The app never sends it by itself.

import { newRequestId } from '../api/postOnce'
import { apiRequest, isNoAnswer } from '../api/request'
import { keepLateDay } from '../logsheet/lateDay'
import { sameRooms } from '../rooms/roomsOfChore'
import { dayKey, today } from '../time/time'
import {
  changeWaiting,
  clearWaitingForTests,
  dayOfWaiting,
  findWaiting,
  keepWaiting,
} from './waitingLogs'

// How long the app waits when it asks if a log is saved.
export const ASK_LIMIT_MS = 3000

// The ids that this page sends now.
const sendingHere = new Set()

// The ids that the API refused here: these logs do not wait any more, and are not saved.
const refusedHere = new Set()

// body: what the person logs, {} for 1, now. Returns the API's answer. While another log of the
// chore waits, this is the second try of that one: isOlderTry in the answer says that the API
// has it as it was before a change. othersBefore: see loggedText. Throws what apiRequest throws.
export async function sendLog(user, task, body) {
  const { timeZone } = user.group
  const before = findWaiting(user.id, task.id)
  const log = {
    requestId: before?.requestId ?? newRequestId(),
    body,
    tappedAt: firstTapOf(before, body, timeZone),
    sentAt: Date.now(),
    reason: before?.reason ?? null,
  }

  keepWaiting(user.id, task.id, log)
  sendingHere.add(log.requestId)
  try {
    const answer = await postLog(task, log)
    // undefined: it is saved, so the phone forgets it.
    changeWaiting(user.id, task.id, log.requestId, undefined)
    keepLateDay(user, answer.completion.completedAt)
    const isOlderTry = before !== null && !isSavedAs(log, answer.completion, timeZone)
    return {
      ...answer,
      isOlderTry,
      othersBefore: task.othersToday ?? [],
    }
  } catch (error) {
    const stillWaiting = waitingAfter(error, log, before)
    if (!stillWaiting) {
      refusedHere.add(log.requestId)
    }
    changeWaiting(user.id, task.id, log.requestId, stillWaiting)
    throw error
  } finally {
    sendingHere.delete(log.requestId)
  }
}

// The time of the first tap, also when the amount changed after it. Not when that tap was on an
// earlier day and the person picked today after it.
function firstTapOf(before, body, timeZone) {
  if (!before) {
    return Date.now()
  }
  const isSame = JSON.stringify(before.body) === JSON.stringify(body)
  const isOfToday = dayKey(new Date(before.tappedAt), timeZone) === today(timeZone)
  return isSame || isOfToday ? before.tappedAt : Date.now()
}

// The API's answer to this try. Throws what apiRequest throws, but not when only the answer
// got lost.
async function postLog(task, { requestId, body, tappedAt, sentAt }) {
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

// What still waits after a try that failed, or undefined: the API refused the log.
function waitingAfter(error, log, before) {
  if (isNoAnswer(error)) {
    return { ...log, sentAt: null, reason: error.status === 0 ? '' : error.message }
  }
  if (before === null || [400, 403, 404].includes(error.status)) {
    return undefined
  }
  // The rooms of the home changed since the tap: the log stays for another pick in the sheet.
  if (isOtherHome(error)) {
    return { ...log, sentAt: null, reason: error.message }
  }
  // Only this try was refused, such as one too many in a minute: the try before it can still be
  // saved.
  return { ...before, sentAt: null, reason: before.reason ?? '' }
}

// A log for rooms that do not fit the home of now, such as one that is gone.
export function isOtherHome(error) {
  return error.status === 409
}

// The questions that have no answer yet, by the id of the log.
const asking = new Map()

// The API's answer to the log with this id, or null: it is not saved, or the API can't be asked.
// A chore of the whole home has a row in each room, and all of them ask at the same moment: that is
// one request.
export function findSaved(taskId, requestId) {
  if (!asking.has(requestId)) {
    asking.set(
      requestId,
      askForSaved(taskId, requestId).finally(() => asking.delete(requestId)),
    )
  }
  return asking.get(requestId)
}

async function askForSaved(taskId, requestId) {
  try {
    const answer = await apiRequest(`/tasks/${taskId}/complete/${requestId}`, {
      timeLimit: ASK_LIMIT_MS,
    })
    return answer.completion ? answer : null
  } catch {
    return null
  }
}

// False for the first try when the person changed something after it.
export function isSavedAs(log, completion, timeZone) {
  const { quantity, selectedOptionId, comment, roomIds } = log.body
  // Without rooms in the body, the API picked them.
  const hasSameRooms =
    roomIds === undefined ||
    sameRooms(
      completion.rooms ?? [],
      roomIds.map((id) => ({ id })),
    )
  return (
    hasSameRooms &&
    completion.quantity === (quantity ?? 1) &&
    (completion.option?.id ?? null) === (selectedOptionId ?? null) &&
    (completion.comment ?? null) === (comment ?? null) &&
    dayKey(new Date(completion.completedAt), timeZone) === dayOfWaiting(log, timeZone)
  )
}

// This page gets the answer itself, so it does not ask for it.
export function isSentHere(requestId) {
  return sendingHere.has(requestId)
}

export function isRefusedHere(requestId) {
  return refusedHere.has(requestId)
}

// Each test starts the app anew: src/test/setup.js calls this after each test.
export function forgetNotLogged() {
  clearWaitingForTests()
  sendingHere.clear()
  refusedHere.clear()
  asking.clear()
}
