// A log of yours that got no answer from the API. It stays, also on another tab and when the
// phone is online again, until a second try works or the person opens the log sheet: words that
// go away by themselves read as "logged". The app never sends it by itself.

import { useEffect, useState } from 'react'

export const NOT_LOGGED = 'Not logged: no connection.'

// By person and chore: { body, lastId }. body: what the second try sends. lastId: your last log
// of the chore before this one, or 0.
const notLogged = new Map()

function keep(key, failed) {
  if (failed) {
    notLogged.set(key, failed)
  } else {
    notLogged.delete(key)
  }
}

// [failed, setFailed], like useState. It ends too when the list has a newer log of yours: this
// one was saved, and only the answer got lost.
export function useNotLogged(userId, task) {
  const key = `${userId} ${task.id}`
  const [failed, setFailed] = useState(() => notLogged.get(key) ?? null)

  // For good: an undo of that log does not bring the words back.
  if (failed && task.myLogToday?.id > failed.lastId) {
    setFailed(null)
  }
  useEffect(() => keep(key, failed), [key, failed])

  // Kept at once: the person may be on another page when the answer does not come.
  function changeFailed(next) {
    keep(key, next)
    setFailed(next)
  }

  return [failed, changeFailed]
}

// Each test starts the app anew: src/test/setup.js calls this after each test.
export function forgetNotLogged() {
  notLogged.clear()
}
