// "Your usual" on this visit: { ids, loading }, the chore ids in their order. The phone
// remembers the order, so a chore has the same place on the next visit.

import { useEffect, useState } from 'react'
import { useFetch } from '../api/useFetch'
import { keepOnPhone, readFromPhone } from '../browser/phoneMemory'
import { USUAL_COUNT, USUAL_DAYS, keepPlaces, usualChores } from './usualChores'

const USUAL_ORDER = 'chorelog.usual'

// A chore archived since is left out, so it takes no place. While something loads, or
// without the logs (they failed to load), there is no "Your usual".
function findUsualIds(monthLogs, tasks, userId, lastOrder) {
  if (!monthLogs || !tasks) {
    return []
  }
  const myLogs = monthLogs.completions.filter((log) => log.user.id === userId)
  const usual = usualChores(myLogs).filter((chore) => tasks.some((task) => task.id === chore.id))
  return keepPlaces(usual, lastOrder).map((chore) => chore.id)
}

// tasks: the chores of the household, or undefined while they load.
export function useUsualChores(tasks, userId) {
  // Loaded once: a log does not change "Your usual" until the next visit,
  // so no row moves under your finger.
  const monthLogs = useFetch(`/completions?days=${USUAL_DAYS}`, { refreshOnReturn: false })
  const [lastOrder] = useState(() => readFromPhone(USUAL_ORDER, userId) ?? [])
  const allIds = findUsualIds(monthLogs.data, tasks, userId, lastOrder)

  // For the next visit. As a text, so it runs only when the order changes.
  const order = JSON.stringify(allIds)
  useEffect(() => {
    if (order !== '[]') {
      keepOnPhone(USUAL_ORDER, userId, JSON.parse(order))
    }
  }, [userId, order])

  return { ids: allIds.slice(0, USUAL_COUNT), loading: monthLogs.loading }
}
