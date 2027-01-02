// "Your usual" on this visit: { ids, lastRooms, isYours, hasOwnLogs, loading }, the chore ids in their
// order. The phone remembers the order, so a chore has the same place on the next visit.
// isYours: false in the first days, while the chores of the household fill it up
// (usualChores.js). hasOwnLogs: this person logged something in these days. lastRooms: Map(chore id ->
// the rooms of their last day with it, or null), see lastRooms.js.

import { useEffect, useState } from 'react'
import { ownerOf } from '../api/lastAnswers'
import { useFetch } from '../api/useFetch'
import { keepOnPhone, readFromPhone } from '../browser/phoneMemory'
import { roomsOfLastDay } from './lastRooms'
import { USUAL_COUNT, USUAL_DAYS, usualForPerson } from './usualChores'

const USUAL_ORDER = 'chorelog.usual'

// While something loads, or without the logs (they failed to load), there is none.
const NONE = { ids: [], isYours: true }

// A trial has an order of its own: the invented logs made it, and a kept trial starts anew.
function orderKey(user) {
  return user.household.trialEndsAt ? `${user.id} trial` : user.id
}

function startVisit(user) {
  return {
    owner: ownerOf(user),
    lastOrder: readFromPhone(USUAL_ORDER, orderKey(user)) ?? [],
    // One time for the whole visit: else a log that gets older than 30 days moves the rows.
    now: new Date(),
    // The first ones of this visit, also when they are from the last one: a newer answer is for the
    // next visit.
    logs: null,
  }
}

// chores: the chores of the household, or undefined while they load.
export function useUsualChores(chores, user) {
  // Loaded once: a log does not change "Your usual" until the next visit,
  // so no row moves under your finger.
  const monthLogs = useFetch(`/logs?days=${USUAL_DAYS}`, { refreshOnReturn: false })
  const [visit, setVisit] = useState(() => startVisit(user))
  // Another household starts a new visit, also when the page stays open.
  if (visit.owner !== ownerOf(user)) {
    setVisit(startVisit(user))
  } else if (visit.logs === null && monthLogs.data) {
    setVisit({ ...visit, logs: monthLogs.data.logs })
  }
  const { lastOrder, now, logs } = visit
  const choreIds = chores?.map((chore) => chore.id)
  const usual = logs && choreIds ? usualForPerson(logs, choreIds, user.id, lastOrder, now) : NONE

  // For the next visit. As a text, so it runs only when the order changes.
  const order = JSON.stringify(usual.ids)
  const key = orderKey(user)
  useEffect(() => {
    if (order !== '[]') {
      keepOnPhone(USUAL_ORDER, key, JSON.parse(order))
    }
  }, [key, order])

  const ids = usual.ids.slice(0, USUAL_COUNT)
  const roomsOf = (id) => roomsOfLastDay(logs, id, user.id, user.household.timeZone)
  return {
    ...usual,
    ids,
    lastRooms: new Map(ids.map((id) => [id, roomsOf(id)])),
    hasOwnLogs: logs?.some((log) => log.user.id === user.id) ?? false,
    loading: monthLogs.loading,
  }
}
