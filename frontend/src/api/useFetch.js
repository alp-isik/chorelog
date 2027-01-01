// Loads data from the API for a page: { data, error, loading, changing,
// reload, reloadOld }. reload() loads it again, after a change or for "Try again". The
// old data stays on screen until the new data is there, so the page does not
// flicker. When a reload fails, the page stays as it is: the person may be in
// the middle of something, and error is only for a page with nothing to show.
// changing: the path is new (another period), and data is still the old one.
// reloadOld() is a reload after a save that made the data wrong for the page that shows next:
// changing is on until the new data is there.
//
// A page that was open before starts with its last answer (lastAnswers.js), and loads behind it.
// Nothing was saved since: it counts as the data, and one that is only seconds old is not asked
// for again. Something was saved: it is old data, so changing is on until the new data is there.
//
// The page also reloads when the app comes back to the front: someone else
// may have logged a chore. Not while a sheet is open, and not when the last
// load is only seconds old.

import { useCallback, useContext, useEffect, useEffectEvent, useRef, useState } from 'react'
import { AuthContext } from '../auth/useAuth'
import { FRESH_MS, lastAnswer, loadAnswer, ownerOf } from './lastAnswers'

// How long a page stays open before it loads behind its last answer. So fast taps on the tabs
// send nothing, and no new data comes in while the tab bar moves.
export const SETTLE_MS = 500

const NOTHING = { path: null, data: null }

// What a page starts with for a path: { loaded, failed }.
function startOf(owner, path) {
  const last = path === null ? null : lastAnswer(owner, path)
  if (last?.error) {
    return { loaded: NOTHING, failed: last.isFresh ? { path, error: last.error } : null }
  }
  if (last) {
    return { loaded: { path: last.isCurrent ? path : null, data: last.data }, failed: null }
  }
  return { loaded: NOTHING, failed: null }
}

// path: an API route, or null to load nothing. refreshOnReturn: false for a
// list that must not move by itself: when the app comes back, or behind its last answer. The
// new answer is then for the next visit.
export function useFetch(path, { refreshOnReturn = true } = {}) {
  const user = useContext(AuthContext)?.user
  // Whose data this is. Nothing of one owner shows to another.
  const owner = ownerOf(user)
  const [asked, setAsked] = useState({ owner, path })
  const [start] = useState(() => startOf(owner, path))
  const [loaded, setLoaded] = useState(start.loaded)
  // The last load, when it failed: { path, error }.
  const [failed, setFailed] = useState(start.failed)
  // The path of the last reload(). A new object each time starts a new load.
  const [turn, setTurn] = useState({ path: null })
  const startedAt = useRef(0)
  const running = useRef(false)

  // Another path or person, before anything of the old one is drawn. With no answer for the new
  // path, the old data stays (changing), but never the data of someone else.
  if (asked.owner !== owner || asked.path !== path) {
    const next = startOf(owner, path)
    setAsked({ owner, path })
    setFailed(next.failed)
    if (asked.owner !== owner || next.loaded.data !== null) {
      setLoaded(next.loaded)
    }
  }

  const mayMove = useEffectEvent(() => refreshOnReturn)

  useEffect(() => {
    if (path === null) {
      return
    }
    const isReload = turn.path === path
    const last = isReload ? null : lastAnswer(owner, path)
    if (last?.isFresh) {
      startedAt.current = last.startedAt
      running.current = false
      return
    }

    // An answer for an old path or a closed page is thrown away here: only lastAnswers keeps it.
    let ignore = false
    const isBehind = last?.isCurrent && !last.error
    startedAt.current = Date.now()
    running.current = true

    function load() {
      loadAnswer(owner, path, { isNew: isReload })
        .then((data) => {
          if (ignore) {
            return
          }
          running.current = false
          setFailed(null)
          if (!isBehind || mayMove()) {
            setLoaded({ path, data })
          }
        })
        .catch((error) => {
          if (ignore) {
            return
          }
          running.current = false
          setFailed({ path, error })
        })
    }

    const timer = isBehind ? setTimeout(load, SETTLE_MS) : null
    if (!isBehind) {
      load()
    }
    return () => {
      ignore = true
      clearTimeout(timer)
    }
  }, [owner, path, turn])

  const reload = useCallback(() => setTurn({ path }), [path])
  const reloadOld = useCallback(() => {
    setLoaded(({ data }) => ({ path: null, data }))
    setTurn({ path })
  }, [path])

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
    reloadOld,
  }
}
