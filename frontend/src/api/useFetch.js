// Loads data from the API for a page: { data, error, loading, changing,
// reload }. reload() loads it again, after a change or for "Try again". The
// old data stays on screen until the new data is there, so the page does not
// flicker. When a reload fails, the page stays as it is: the person may be in
// the middle of something, and error is only for a page with nothing to show.
// changing: the path is new (another period), and data is still the old one.
//
// The page also reloads when the app comes back to the front: someone else
// may have logged a chore. Not while a sheet is open, and not when the last
// load is only seconds old.

import { useCallback, useEffect, useRef, useState } from 'react'
import { apiRequest } from './request'

const FRESH_MS = 5000

// path: an API route, or null to load nothing. refreshOnReturn: false for a
// list that must not move when the app comes back.
export function useFetch(path, { refreshOnReturn = true } = {}) {
  const [loaded, setLoaded] = useState({ path: null, data: null })
  // The last load, when it failed: { path, error }.
  const [failed, setFailed] = useState(null)
  // A new object each time starts a new load.
  const [turn, setTurn] = useState({})
  const startedAt = useRef(0)
  const running = useRef(false)

  useEffect(() => {
    if (path === null) {
      return
    }
    // An answer for an old path or a closed page is thrown away.
    let ignore = false
    startedAt.current = Date.now()
    running.current = true

    apiRequest(path)
      .then((data) => {
        if (ignore) {
          return
        }
        running.current = false
        setLoaded({ path, data })
        setFailed(null)
      })
      .catch((error) => {
        if (ignore) {
          return
        }
        running.current = false
        setFailed({ path, error })
      })

    return () => {
      ignore = true
    }
  }, [path, turn])

  const reload = useCallback(() => setTurn({}), [])

  // Phones tell it by visibilitychange, a computer with two windows by focus.
  useEffect(() => {
    if (!refreshOnReturn) {
      return
    }

    function handleReturn() {
      if (document.visibilityState !== 'visible') {
        return
      }
      if (running.current || Date.now() - startedAt.current < FRESH_MS) {
        return
      }
      if (document.querySelector('dialog[open]')) {
        return
      }
      reload()
    }

    document.addEventListener('visibilitychange', handleReturn)
    window.addEventListener('focus', handleReturn)
    return () => {
      document.removeEventListener('visibilitychange', handleReturn)
      window.removeEventListener('focus', handleReturn)
    }
  }, [refreshOnReturn, reload])

  // A page that did not load without internet tries again when the phone is online.
  const isLost = failed?.path === path && failed.error.status === 0
  useEffect(() => {
    if (!isLost) {
      return
    }
    window.addEventListener('online', reload)
    return () => window.removeEventListener('online', reload)
  }, [isLost, reload])

  const hasData = loaded.path === path
  const error = failed?.path === path ? failed.error : null
  // 404 is an answer, not a failed load: what the page shows is gone.
  const showsError = error !== null && (!hasData || error.status === 404)
  const waiting = path !== null && !hasData && error === null

  return {
    data: loaded.data,
    error: showsError ? error : null,
    loading: waiting && loaded.data === null,
    changing: waiting && loaded.data !== null,
    reload,
  }
}
