// The last answer of each API route that a page loaded, so a page that was open before shows
// something at once (useFetch.js), and fast taps on the tabs do not ask for the same thing again.
//
// They belong to one person in one household (ownerOf): for anybody else there are none. Only the
// memory of this tab has them, never the phone.

import { apiRequest, changeCount, isTooMany } from './request'

// An answer this young is not asked for again, when nothing was saved after it.
export const FRESH_MS = 5000
// An older one is not shown any more: the page loads as if it was never open.
const KEEP_MS = 60 * 60 * 1000

// By path: { data, startedAt, change }, or for a refusal { error, startedAt, change }. change: the
// changeCount() when it was asked.
let answers = new Map()
// By path: { change, promise }.
let running = new Map()
let ownerOfAll = null

// Whose data an answer is. A trial that was kept is another home: its invented logs are gone, but the
// person and the household keep their ids.
export function ownerOf(user) {
  if (!user) {
    return null
  }
  const trial = user.household?.trialEndsAt ? ' trial' : ''
  return `${user.id} ${user.householdId}${trial}`
}

export function forgetAnswers() {
  answers = new Map()
  running = new Map()
  ownerOfAll = null
}

// { data, startedAt, isCurrent, isFresh }, with error in place of data after a refusal, or null.
// isCurrent: nothing was saved after it. isFresh: it is also only seconds old.
export function lastAnswer(owner, path) {
  const answer = owner === ownerOfAll ? answers.get(path) : undefined
  const age = answer ? Date.now() - answer.startedAt : 0
  if (!answer || age > KEEP_MS) {
    return null
  }
  const isCurrent = answer.change === changeCount()
  return { ...answer, isCurrent, isFresh: isCurrent && age < FRESH_MS }
}

// Asks the API and keeps the answer, also when the page is closed by then. The same request that
// runs already is used, but not for isNew: a reload.
export function loadAnswer(owner, path, { isNew }) {
  if (owner !== ownerOfAll) {
    forgetAnswers()
    ownerOfAll = owner
  }
  const before = running.get(path)
  if (!isNew && before?.change === changeCount()) {
    return before.promise
  }

  const mine = { change: changeCount(), startedAt: Date.now() }
  // After a change of the person, or a newer request, this answer is not kept.
  const keep = (answer) => {
    if (running.get(path) === mine) {
      running.delete(path)
      if (answer) {
        answers.set(path, { ...answer, startedAt: mine.startedAt, change: mine.change })
      }
    }
  }
  mine.promise = apiRequest(path).then(
    (data) => {
      keep({ data })
      return data
    },
    (error) => {
      // Too many requests: a page with nothing to show must not ask again with each tap. An older
      // answer is better than that error.
      keep(isTooMany(error) && !answers.has(path) ? { error } : null)
      throw error
    },
  )
  running.set(path, mine)
  return mine.promise
}
