// A list of logs that loads page by page, newest first:
// { logs, hasMore, error, loading, changing, reload, loadMore, remove, add, move }.
// path: an API route that answers { completions, next }.

import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api/request'
import { useFetch } from '../api/useFetch'
import { useKeptState } from '../browser/keptPlace'

const NONE_OPENED = { path: null, count: 0 }

// The page of logs after a place in the list: { completions, next }.
function loadPage(path, after) {
  const join = path.includes('?') ? '&' : '?'
  return apiRequest(`${path}${join}after=${after}`)
}

// A number of pages after a place, as one: { logs, next }.
async function loadPages(path, after, count) {
  let logs = []
  let next = after
  for (let loaded = 0; loaded < count && next !== null; loaded += 1) {
    const page = await loadPage(path, next)
    logs = [...logs, ...page.completions]
    next = page.next
  }
  return { logs, next }
}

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
  // How many pages "Show more" opened in the list of one path, also after Back.
  const [opened, setOpened] = useKeptState(`logs ${path}`, NONE_OPENED)
  const openCount = opened.path === path ? opened.count : 0
  // Those pages. They belong to one answer for the first page.
  const [more, setMore] = useState({ first: null, logs: [], next: null })
  // An opened list does not move by itself.
  const first = useFetch(path, { refreshOnReturn: openCount === 0 })
  const [removedIds, setRemovedIds] = useState([])
  // The logs that add() and move() put in or took out: { first, log, isHere }, one for each log.
  // Like the pages above, they belong to one first page.
  const [added, setAdded] = useState([])

  // The first page loaded again, so the opened ones must too.
  const mustReopen =
    openCount > 0 && first.data !== null && !first.changing && more.first !== first.data
  // After Back, nothing shows before all of them are there: the page must be as long as it was.
  const isReopening = openCount > 0 && more.first === null && !first.error
  useEffect(() => {
    if (!mustReopen) {
      return
    }
    let ignore = false
    loadPages(path, first.data.next, openCount)
      .then((pages) => !ignore && setMore({ first: first.data, ...pages }))
      // The first page stays, with "Show more".
      .catch(() => !ignore && setOpened(NONE_OPENED))
    return () => {
      ignore = true
    }
  }, [mustReopen, path, first.data, openCount, setOpened])

  let logs = first.data?.completions ?? []
  let next = first.data?.next ?? null
  // Is it still the same answer? A reload makes a new object, also with the same logs in it.
  if (first.data && more.first === first.data) {
    logs = [...logs, ...more.logs]
    next = more.next
  }
  for (const { log, isHere } of added.filter((one) => one.first === first.data)) {
    const loaded = logs.find((other) => other.id === log.id)
    // "Show more" brought it after the change.
    if (isHere && loaded?.completedAt === log.completedAt) {
      continue
    }
    const others = logs.filter((other) => other !== loaded)
    const longer = withLog(others, log)
    // One after the last log of the page comes with "Show more".
    const comesLater = next !== null && longer.at(-1) === log
    logs = isHere && !comesLater ? longer : others
  }
  logs = logs.filter((log) => !removedIds.includes(log.id))

  // Returns the first log it added, or null. The log is on the page when it
  // returns, so the focus can go there. A failed load throws.
  async function loadMore() {
    const page = await loadPage(path, next)
    flushSync(() => {
      setOpened({ path, count: openCount + 1 })
      setMore((shown) => ({
        first: first.data,
        logs: [...(shown.first === first.data ? shown.logs : []), ...page.completions],
        next: page.next,
      }))
    })
    return page.completions[0] ?? null
  }

  // Takes a deleted log out of the list. No reload: each page that "Show more" opened would
  // load again.
  function remove(log) {
    setRemovedIds((ids) => [...ids, log.id])
  }

  // Puts a new log at its place in the list, also without a reload.
  function add(log) {
    move(log, true)
  }

  // Puts a log that has another day now at its new place. isHere: false when that day is not in
  // this list, but a list of other days can still show it.
  function move(log, isHere) {
    setAdded((all) => [
      ...all.filter((one) => one.log.id !== log.id),
      { first: first.data, log, isHere },
    ])
  }

  return {
    logs,
    hasMore: next !== null,
    error: first.error,
    loading: first.loading || isReopening,
    changing: first.changing,
    reload: first.reload,
    loadMore,
    remove,
    add,
    move,
  }
}
