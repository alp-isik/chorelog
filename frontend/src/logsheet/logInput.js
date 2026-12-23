// The values of a log beyond one tap (how many, a note, today or an earlier
// day), their check in the browser and the body they add to the log.
// LogDetails shows the fields.

import { useState } from 'react'
import { forDay } from '../logbook/logMessages'
import { dayBefore, dayKey, daysBefore, noonIn, today } from '../time/time'

// The most times one log can count, like the API (a test compares them). More: log it again.
export const MAX_QUANTITY = 10

// The same as LOG_DAYS_BACK in the API (backend/services/completion.js).
export const LOG_DAYS_BACK = 30

// The first day that a log can have, in the household's time zone.
export function firstLogDay(timeZone) {
  return daysBefore(today(timeZone), LOG_DAYS_BACK)
}

export function isLogDay(day, timeZone) {
  return day >= firstLogDay(timeZone) && day <= today(timeZone)
}

// when: 'today', 'yesterday' or 'pick'. day: the earlier day, like
// "2026-12-17", set at the tap: after midnight it is still the day the
// person meant. loggedAt: only for a log that is logged again, the time it had.
const START = { quantity: 1, note: '', when: 'today', day: '' }

// The values that log the same again. log: one of the API, or one that did not get there
// (chores/notLogged.js). That one has no completedAt when it is for now.
export function detailsOfLog({ quantity, comment, completedAt }, timeZone) {
  const day = completedAt ? dayKey(new Date(completedAt), timeZone) : today(timeZone)
  const details = { quantity, note: comment ?? '', loggedAt: completedAt }
  if (day === today(timeZone)) {
    return { ...START, ...details }
  }
  return { ...details, when: day === dayBefore(today(timeZone)) ? 'yesterday' : 'pick', day }
}

// [details, change]: change({ note: 'x' }) sets only the values it is given.
export function useLogDetails(start = START) {
  const [details, setDetails] = useState(start)
  const change = (changes) => setDetails((current) => ({ ...current, ...changes }))
  return [details, change]
}

// The first problem as { text, field }, or null. timeZone: the household's.
export function checkDetails(task, details, timeZone) {
  if (task.requiresComment && !details.note.trim()) {
    return { field: 'note', text: 'This chore needs a note.' }
  }
  if (details.when === 'today') {
    return null
  }
  if (!details.day) {
    return { field: 'day', text: 'Pick the day you did it.' }
  }
  if (details.day > today(timeZone)) {
    return { field: 'day', text: 'Pick a day that is not in the future.' }
  }
  // Also a year typed with 2 digits: "26" is the year 26. The API has the same text.
  if (details.day < firstLogDay(timeZone)) {
    return { field: 'day', text: `You can log a chore at most ${LOG_DAYS_BACK} days back.` }
  }
  return null
}

// The day of the log for its button: " for yesterday" or " for Wednesday 16
// December". Nothing for today, with no day picked yet, or for a day that
// checkDetails refuses.
export function pickedDayText(details, timeZone) {
  if (details.when === 'today' || !isLogDay(details.day, timeZone)) {
    return ''
  }
  return forDay(details.day, timeZone)
}

// The log's body, without the option. A log for today has no completedAt:
// the API takes the time of now, so it is never in the future. An earlier day
// is sent as noon of that day in the household's time zone. A removed log that is logged again
// on its own day keeps its time.
export function detailsBody(details, timeZone) {
  const body = { quantity: details.quantity }
  if (details.note.trim()) {
    body.comment = details.note.trim()
  }
  const todayKey = today(timeZone)
  const day = details.when === 'today' ? todayKey : details.day
  if (details.loggedAt && dayKey(new Date(details.loggedAt), timeZone) === day) {
    body.completedAt = details.loggedAt
  } else if (day !== todayKey) {
    body.completedAt = noonIn(day, timeZone).toISOString()
  }
  return body
}
