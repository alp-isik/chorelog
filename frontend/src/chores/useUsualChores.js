// "Your usual" on this visit: { ids, isYours, hasOwnLogs, loading }, the chore ids in their
// order. The phone remembers the order, so a chore has the same place on the next visit.
// isYours: false in the first days, while the chores of the household fill it up
// (usualChores.js). hasOwnLogs: this person logged something in these days.

import { useEffect, useState } from 'react'
import { useFetch } from '../api/useFetch'
import { keepOnPhone, readFromPhone } from '../browser/phoneMemory'
import { USUAL_COUNT, USUAL_DAYS, usualForPerson } from './usualChores'

const USUAL_ORDER = 'chorelog.usual'

// While something loads, or without the logs (they failed to load), there is none.
const NONE = { ids: [], isYours: true }

// tasks: the chores of the household, or undefined while they load.
export function useUsualChores(tasks, userId) {
  // Loaded once: a log does not change "Your usual" until the next visit,
  // so no row moves under your finger.
  const monthLogs = useFetch(`/completions?days=${USUAL_DAYS}`, { refreshOnReturn: false })
  const [lastOrder] = useState(() => readFromPhone(USUAL_ORDER, userId) ?? [])
  // One time for the whole visit: else a log that gets older than 30 days moves the rows.
  const [now] = useState(() => new Date())
  const logs = monthLogs.data?.completions
  const taskIds = tasks?.map((task) => task.id)
  const usual = logs && taskIds ? usualForPerson(logs, taskIds, userId, lastOrder, now) : NONE

  // For the next visit. As a text, so it runs only when the order changes.
  const order = JSON.stringify(usual.ids)
  useEffect(() => {
    if (order !== '[]') {
      keepOnPhone(USUAL_ORDER, userId, JSON.parse(order))
    }
  }, [userId, order])

  return {
    ...usual,
    ids: usual.ids.slice(0, USUAL_COUNT),
    hasOwnLogs: logs?.some((log) => log.user.id === userId) ?? false,
    loading: monthLogs.loading,
  }
}
