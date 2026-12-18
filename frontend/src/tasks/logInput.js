// The values of a log beyond one tap (how many, a note, "now" or an
// earlier time), their check in the browser and the body they add to the
// log. LogDetails shows the fields.

import { useState } from 'react'

// The most times one log can count, like the API. More: log it again.
export const MAX_QUANTITY = 10

const START = { quantity: 1, note: '', when: 'now', earlierTime: '', latestTime: '' }

// [details, change]: change({ note: 'x' }) sets only the values it is given.
export function useLogDetails() {
  const [details, setDetails] = useState(START)
  const change = (changes) => setDetails((current) => ({ ...current, ...changes }))
  return [details, change]
}

// The first problem as { text, field }, or null.
export function checkDetails(task, details) {
  if (task.requiresComment && !details.note.trim()) {
    return { field: 'note', text: 'This chore needs a note.' }
  }
  if (details.when === 'earlier') {
    const earlier = new Date(details.earlierTime)
    if (!details.earlierTime || isNaN(earlier)) {
      return { field: 'time', text: 'Pick when you did it.' }
    }
    if (earlier > new Date()) {
      return { field: 'time', text: 'Pick a time that is not in the future.' }
    }
  }
  return null
}

// The log's body, without the option. completedAt is left out for "now": a
// phone clock that runs ahead would send a time in the future. The API takes
// up to 2 minutes ahead as now, and refuses more.
export function detailsBody(details) {
  const body = { quantity: details.quantity }
  if (details.note.trim()) {
    body.comment = details.note.trim()
  }
  if (details.when === 'earlier') {
    body.completedAt = new Date(details.earlierTime).toISOString()
  }
  return body
}
