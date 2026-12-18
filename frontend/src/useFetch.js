// Loads data from the API for a page: { data, error, loading, reload,
// refresh }. Both load it again and keep the old data on screen until the
// new data is there, so the page does not flicker. reload() is for "Try
// again" and after a change. refresh() is the quiet one: when it fails, the
// page stays as it is.
//
// The page also refreshes when the app comes back to the front: someone else
// may have logged a chore. Not while a sheet is open, and not when the last
// load is only seconds old.

import { useCallback, useEffect, useRef, useState } from 'react'
import { apiRequest } from './api'

const FRESH_MS = 5000

// path: an API route, or null to load nothing. refreshOnReturn: false for a
// list that must not move when the app comes back.
export function useFetch(path, { refreshOnReturn = true } = {}) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(path !== null)
  // A new object each time starts a new load.
  const [turn, setTurn] = useState({ quiet: false })
  const startedAt = useRef(0)
  const running = useRef(false)
  // The path of the data on screen.
  const shownPath = useRef(null)

  useEffect(() => {
    if (path === null) {
      return
    }
    // An answer for an old path or a closed page is thrown away.
    let ignore = false
    startedAt.current = Date.now()
    running.current = true

    apiRequest(path)
      .then((result) => {
        if (ignore) {
          return
        }
        running.current = false
        shownPath.current = path
        setData(result)
        setError(null)
        setLoading(false)
      })
      .catch((requestError) => {
        if (ignore) {
          return
        }
        running.current = false
        if (turn.quiet && shownPath.current === path) {
          return
        }
        setError(requestError)
        setLoading(false)
      })

    return () => {
      ignore = true
    }
  }, [path, turn])

  const reload = useCallback(() => setTurn({ quiet: false }), [])
  const refresh = useCallback(() => setTurn({ quiet: true }), [])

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
      refresh()
    }

    document.addEventListener('visibilitychange', handleReturn)
    window.addEventListener('focus', handleReturn)
    return () => {
      document.removeEventListener('visibilitychange', handleReturn)
      window.removeEventListener('focus', handleReturn)
    }
  }, [refreshOnReturn, refresh])

  return { data, error, loading, reload, refresh }
}
