// Who did a chore last in some rooms: a picked room or floor, or every room that the chore is for.
// From the API: lastByRoom has the newest log of each room, { roomId, completedAt, userId, username,
// others }. others: who else did it there on that day, [{ userId, username }].

const isOneLog = (a, b) => a.completedAt === b.completedAt && a.userId === b.userId

// The newest log of each of these rooms where the chore was ever done.
export function logsIn(task, rooms) {
  const ids = new Set(rooms.map(({ id }) => id))
  return (task.lastByRoom ?? []).filter(({ roomId }) => ids.has(roomId))
}

// Null: nobody ever did it here. Else the first that fits:
// - { doneToday: logs }: every room was done today, in one log or room by room, the newest first.
// - { lastDay: logs }: the same for an earlier day, when one log is the newest one of every room.
// - { part: { count, of } }: today only some of the rooms, such as 1 of 10.
// - { isEveryRoom }: the rooms have other newest logs, or some have none, and today there was none.
export function lastHere(task, rooms, isOfToday) {
  const logs = logsIn(task, rooms).toSorted(
    (a, b) => new Date(b.completedAt) - new Date(a.completedAt),
  )
  if (logs.length === 0) {
    return null
  }
  const today = logs.filter(isOfToday)
  if (today.length === rooms.length) {
    return { doneToday: today }
  }
  const isEveryRoom = logs.length === rooms.length
  if (isEveryRoom && logs.every((one) => isOneLog(one, logs[0]))) {
    return { lastDay: logs }
  }
  if (today.length > 0) {
    return { part: { count: today.length, of: rooms.length } }
  }
  return { isEveryRoom }
}

// The newest log of a chore, whatever its rooms, in the same shape as one of lastByRoom. Null: never.
export function lastLogOf({ lastLoggedAt, lastLoggedBy, lastLoggedOthers = [] }) {
  if (!lastLoggedBy) {
    return null
  }
  const { id: userId, username } = lastLoggedBy
  return { completedAt: lastLoggedAt, userId, username, others: lastLoggedOthers }
}

// Who did it today in all rooms of these logs, and how often: [{ name, times }], you first. Two logs
// of the whole home are 2 times, a log for each of its rooms is 1. logs: doneToday of lastHere.
export function peopleOfToday(task, logs, user) {
  const { myLogsToday = [], othersToday = [] } = task
  return peopleOfDay(logs, user).map(({ userId, name }) => {
    // By the id: two people can have the same name.
    const theirs =
      userId === user.id ? myLogsToday : othersToday.filter((log) => log.userId === userId)
    const timesIn = logs.map(({ roomId }) =>
      theirs
        .filter(({ rooms }) => rooms?.some(({ id }) => id === roomId))
        .reduce((total, { quantity }) => total + quantity, 0),
    )
    return { name, times: Math.min(...timesIn) }
  })
}

// "Linn", or "Linn 2×".
export function nameAndTimes({ name, times }) {
  return times > 1 ? `${name} ${times}×` : name
}

// Everybody who did it on the last day of these logs, you first, as a long line is cut at its end:
// ["You", "Linn"]. logs: the newest first.
export function namesOfDay(logs, user) {
  return peopleOfDay(logs, user).map(({ name }) => name)
}

// The same, as [{ userId, name }].
function peopleOfDay(logs, user) {
  const names = new Map()
  for (const { others, ...newest } of logs) {
    for (const { userId, username } of [newest, ...others]) {
      names.set(userId, username)
    }
  }
  const isYou = names.delete(user.id)
  const others = [...names].map(([userId, name]) => ({ userId, name }))
  return [...(isYou ? [{ userId: user.id, name: 'You' }] : []), ...others]
}
