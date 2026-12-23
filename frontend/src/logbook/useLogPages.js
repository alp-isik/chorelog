// A list of logs that loads page by page, newest first:
// { logs, hasMore, error, loading, changing, reload, loadMore, remove, add }.
// path: an API route that answers { completions, next }.

import { useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api/request'
import { useFetch } from '../api/useFetch'

// By the time it was done, then by the id, like the API.
function isNewer(log, other) {
  const later = new Date(log.completedAt) - new Date(other.completedAt)
  return later > 0 || (later === 0 && log.id > other.id)
}

// The logs with one more, at its place.
export function withLog(logs, log) {
  const index = logs.findIndex((other) => isNewer(log, other))
  return index === -1 ? [...logs, log] : logs.toSpliced(index, 0, log)
}

export function useLogPages(path) {
  // The pages after the first one. They belong to one answer for the first
  // page: after another path or a reload, the list starts over.
  const [more, setMore] = useState({ path: null, first: null, logs: [], next: null })
  // A refresh would close the pages that "Show more" opened.
  const first = useFetch(path, { refreshOnReturn: more.path !== path })
  const [removedIds, setRemovedIds] = useState([])
  // The logs that add() put in. Like the pages above, they belong to one first page.
  const [added, setAdded] = useState([])

  let logs = first.data?.completions ?? []
  let next = first.data?.next ?? null
  if (first.data && more.first === first.data) {
    logs = [...logs, ...more.logs]
    next = more.next
  }
  for (const { log } of added.filter((one) => one.first === first.data)) {
    const isLoaded = logs.some((other) => other.id === log.id)
    const longer = withLog(logs, log)
    // One after the last log of the page comes with "Show more".
    const comesLater = next !== null && longer.at(-1) === log
    if (!isLoaded && !comesLater) {
      logs = longer
    }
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

  // Puts a new log at its place in the list, also without a reload.
  function add(log) {
    setAdded((all) => [...all, { first: first.data, log }])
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
    add,
  }
}
