// "Your usual", on top of the chore list: the chores you logged at least
// twice in the last 30 days, most done first. One log with a big amount is not
// usual yet, so the check counts logs. The page keeps the places of the last
// visit (keepPlaces) and shows the first USUAL_COUNT.
//
// In the first days a person has few of them, or none. Until there are ENOUGH_OWN, the
// chores that the household does most fill the free places, also one that was logged once.

export const USUAL_DAYS = 30
export const USUAL_COUNT = 6
const ENOUGH_OWN = 3
// A chore passes the one above it when it was done this many times more.
const CLEARLY_AHEAD = 3
const USUAL_MIN_LOGS = 2
const DAY_MS = 24 * 60 * 60 * 1000

// How often the chores in these logs were done: a log with an amount of 3
// counts as 3, like on How often.
function timesDone(logs) {
  return logs.reduce((total, log) => total + log.quantity, 0)
}

// [{ id, name, times }], a tie by name. minLogs: a chore with fewer logs is left out.
export function usualChores(logs, now = new Date(), minLogs = USUAL_MIN_LOGS) {
  const since = now.getTime() - USUAL_DAYS * DAY_MS
  const logsByChore = new Map()
  for (const log of logs) {
    if (new Date(log.doneAt).getTime() < since) {
      continue
    }
    const choreLogs = logsByChore.get(log.chore.id) ?? []
    logsByChore.set(log.chore.id, [...choreLogs, log])
  }
  return [...logsByChore.values()]
    .filter((choreLogs) => choreLogs.length >= minLogs)
    .map((choreLogs) => ({
      id: choreLogs[0].chore.id,
      name: choreLogs[0].chore.name,
      times: timesDone(choreLogs),
    }))
    .sort((a, b) => b.times - a.times || a.name.localeCompare(b.name))
}

// The same chores in the order of the last visit (lastIds), so a thumb that
// knows the place hits the right one. A chore that is new goes to the end.
// Then each one moves up past the chores it is clearly ahead of.
export function keepPlaces(usual, lastIds) {
  const known = lastIds
    .map((id) => usual.find((chore) => chore.id === id))
    .filter((chore) => chore !== undefined)
  const added = usual.filter((chore) => !lastIds.includes(chore.id))

  const ordered = []
  for (const chore of [...known, ...added]) {
    let place = ordered.length
    while (place > 0 && chore.times - ordered[place - 1].times >= CLEARLY_AHEAD) {
      place -= 1
    }
    ordered.splice(place, 0, chore)
  }
  return ordered
}

// The group on top for one person: { ids, isYours }, all of its chores in their order. Your
// own come first. isYours: false while the household's chores fill it up.
// logs: of the whole household. choreIds: the chores on the list now, so one that was archived
// takes no place. lastIds: the order of the last visit. now: the start of the visit.
export function usualForPerson(logs, choreIds, userId, lastIds, now) {
  const isOnList = (chore) => choreIds.includes(chore.id)
  const myLogs = logs.filter((log) => log.user.id === userId)
  const own = keepPlaces(usualChores(myLogs, now).filter(isOnList), lastIds).map(({ id }) => id)
  if (own.length >= ENOUGH_OWN) {
    return { ids: own, isYours: true }
  }
  const others = usualChores(logs, now, 1).filter(
    (chore) => isOnList(chore) && !own.includes(chore.id),
  )
  return { ids: [...own, ...keepPlaces(others, lastIds).map(({ id }) => id)], isYours: false }
}
