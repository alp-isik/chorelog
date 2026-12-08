// Loads data from the API for a page: { data, error, loading, reload }.
// reload() loads it again, for example after a change. The old data stays
// on screen while it reloads, so the page does not flicker.

import { useCallback, useEffect, useState } from 'react'
import { apiRequest } from './api'

export function useFetch(path) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    // An answer for an old path or a closed page is thrown away.
    let ignore = false

    apiRequest(path)
      .then((result) => {
        if (!ignore) {
          setData(result)
          setError(null)
          setLoading(false)
        }
      })
      .catch((requestError) => {
        if (!ignore) {
          setError(requestError)
          setLoading(false)
        }
      })

    return () => {
      ignore = true
    }
  }, [path, reloadCount])

  const reload = useCallback(() => setReloadCount((count) => count + 1), [])

  return { data, error, loading, reload }
}
