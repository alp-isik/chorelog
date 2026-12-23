// A log of yours that got no answer from the API. Nobody knows if it was saved, so nothing here
// guesses: each log has a random id (requestId), and the API tells if it has the one with that
// id. Until it has, the log stays on its chore, also on another tab, after a reload and when the
// phone is online again: words that go away by themselves read as "logged". Each second try is
// this same log with the same id, however late, so it is never there twice. The app never sends
// it by itself.

import { useEffect, useEffectEvent, useSyncExternalStore } from 'react'
import { newRequestId } from '../api/postOnce'
import { apiRequest } from '../api/request'
import { keepOnPhone, readFromPhone } from '../browser/phoneMemory'
import { forDay } from '../logbook/logMessages'
import { dayKey, noonIn, today } from '../time/time'

const ON_PHONE = 'chorelog.notLogged'
// The person waits for this one after the time limit of the log itself.
const ASK_LIMIT_MS = 3000

// By person and chore: { requestId, body, day, reason }, or null. body: what was sent. day: the
// day of that tap. reason: the words of the API, or null for a lost connection. All rows of the chore share it. The phone has the same, for after a reload.
const notLogged = new Map()
const listeners = new Set()

function find(userId, taskId) {
  const key = `${userId} ${taskId}`
  if (!notLogged.has(key)) {
    notLogged.set(key, readFromPhone(ON_PHONE, userId)?.[taskId] ?? null)
  }
  return notLogged.get(key)
}

function keep(userId, taskId, failed) {
  notLogged.set(`${userId} ${taskId}`, failed)
  const others = readFromPhone(ON_PHONE, userId)
  // JSON leaves out what is undefined.
  keepOnPhone(ON_PHONE, userId, { ...others, [taskId]: failed ?? undefined })
  listeners.forEach((listener) => listener())
}

// Only this one: another row can have a newer one by now.
function forget(userId, taskId, requestId) {
  if (find(userId, taskId)?.requestId === requestId) {
    keep(userId, taskId, null)
  }
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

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

// What a second try sends. A log without a time is for now: after midnight it is still for the
// day of the first tap.
function bodyForItsDay({ body, day }, timeZone) {
  if (body.completedAt || day === today(timeZone)) {
    return body
  }
  return { ...body, completedAt: noonIn(day, timeZone).toISOString() }
}

// False for the first try when the person changed something after it.
function isLogOf(body, completion, timeZone) {
  const day = (moment) => dayKey(new Date(moment), timeZone)
  return (
    completion.quantity === (body.quantity ?? 1) &&
    (completion.option?.id ?? null) === (body.selectedOptionId ?? null) &&
    (completion.comment ?? null) === (body.comment ?? null) &&
    day(completion.completedAt) === day(body.completedAt ?? Date.now())
  )
}

// The log can be saved all the same: only then it is kept.
export function isNoAnswer(error) {
  return error.status === 0 || error.status >= 500
}

// Sends a log, and returns the API's answer. While one is not logged, it is the second try of
// that one: isFirstTry in the answer says that the API has it as it was before a change.
// Throws what apiRequest throws.
export async function sendLog(user, task, body) {
  const { timeZone } = user.group
  const before = find(user.id, task.id)
  const isSame = before !== null && JSON.stringify(before.body) === JSON.stringify(body)
  const current = isSame ? before : { body, day: today(timeZone) }
  const requestId = before?.requestId ?? newRequestId()
  const sent = bodyForItsDay(current, timeZone)

  let answer
  try {
    answer = await apiRequest(`/tasks/${task.id}/complete`, {
      method: 'POST',
      body: { ...sent, requestId },
    })
  } catch (error) {
    // The API looked at this log and refused it, so it is not saved.
    if ([400, 403, 404].includes(error.status)) {
      forget(user.id, task.id, requestId)
    }
    if (!isNoAnswer(error)) {
      throw error
    }
    answer = await findSaved(task.id, requestId)
    if (!answer) {
      const reason = error.status === 0 ? null : error.message
      keep(user.id, task.id, { ...current, requestId, reason })
      throw error
    }
  }
  forget(user.id, task.id, requestId)
  return { ...answer, isFirstTry: before !== null && !isLogOf(sent, answer.completion, timeZone) }
}

// Your log of this chore that got no answer, or null: { text, body, asLog }. body: for "Try
// again". asLog: the start of the log sheet. The API is asked for it when the list loads
// (task is a new object then), when the phone is online and when the sheet of this row closes.
// It has it: onSaved(answer) runs.
export function useNotLogged(user, task, { sheetOpen, onSaved }) {
  const failed = useSyncExternalStore(subscribe, () => find(user.id, task.id))
  const { timeZone } = user.group

  const askIfSaved = useEffectEvent(async () => {
    if (!failed || isSheetOpen()) {
      return
    }
    const { requestId } = failed
    const answer = await findSaved(task.id, requestId)
    // Another row was first, or the person has it in the sheet now.
    if (!answer || find(user.id, task.id)?.requestId !== requestId || isSheetOpen()) {
      return
    }
    const sent = bodyForItsDay(failed, timeZone)
    onSaved({ ...answer, isFirstTry: !isLogOf(sent, answer.completion, timeZone) })
    forget(user.id, task.id, requestId)
  })
  useEffect(() => {
    askIfSaved()
    const handleOnline = () => askIfSaved()
    window.addEventListener('online', handleOnline)
    return () => window.removeEventListener('online', handleOnline)
  }, [task, sheetOpen])

  if (!failed) {
    return null
  }
  const body = bodyForItsDay(failed, timeZone)
  const day = body.completedAt ? dayKey(new Date(body.completedAt), timeZone) : failed.day
  return {
    text: `Not logged${forDay(day, timeZone)}${failed.reason ? `. ${failed.reason}` : ': no connection.'}`,
    body: failed.body,
    asLog: {
      option: { id: body.selectedOptionId ?? null },
      quantity: body.quantity ?? 1,
      comment: body.comment ?? null,
      completedAt: body.completedAt,
    },
  }
}

// The open sheet can hold this log. It must not go then: the next tap in the sheet would log it
// a second time.
function isSheetOpen() {
  return document.querySelector('dialog[open]') !== null
}

// Each test starts the app anew: src/test/setup.js calls this after each test.
export function forgetNotLogged() {
  notLogged.clear()
}
