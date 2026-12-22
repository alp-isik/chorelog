// A list of logs that loads page by page, newest first:
// { logs, hasMore, error, loading, changing, reload, loadMore, remove }.
// path: an API route that answers { completions, next }.

import { useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api/request'
import { useFetch } from '../api/useFetch'

export function useLogPages(path) {
  // The pages after the first one. They belong to one answer for the first
  // page: after another path or a reload, the list starts over.
  const [more, setMore] = useState({ path: null, first: null, logs: [], next: null })
  // A refresh would close the pages that "Show more" opened.
  const first = useFetch(path, { refreshOnReturn: more.path !== path })
  const [removedIds, setRemovedIds] = useState([])

  let logs = first.data?.completions ?? []
  let next = first.data?.next ?? null
  if (first.data && more.first === first.data) {
    logs = [...logs, ...more.logs]
    next = more.next
  }
  logs = logs.filter((log) => !removedIds.includes(log.id))

  // Returns the first log it added, or null. The log is on the page when it
  // returns, so the focus can go there. A failed load throws.
  async function loadMore() {
    const join = path.includes('?') ? '&' : '?'
    const page = await apiRequest(`${path}${join}after=${next}`)
    flushSync(() =>
      setMore((shown) => ({
        path,
        first: first.data,
        logs: [...(shown.first === first.data ? shown.logs : []), ...page.completions],
        next: page.next,
      })),
    )
    return page.completions[0] ?? null
  }

  // Takes a deleted log out of the list. No reload: it would close the
  // pages that "Show more" opened.
  function remove(log) {
    setRemovedIds((ids) => [...ids, log.id])
  }

  return {
    logs,
    hasMore: next !== null,
    error: first.error,
    loading: first.loading,
    changing: first.changing,
    reload: first.reload,
    loadMore,
    remove,
  }
}
