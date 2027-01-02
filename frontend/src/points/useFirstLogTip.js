// The tip on the note on Chores says how to log. It shows to a person who never logged a chore in
// this household, and never again after that: also not in a new month without points.
//
// The points on the note and the logs behind "Your usual" are there anyway, and mostly show a
// log of this person. Only when they do not, the streaks are asked: they count all logs.

import { useState } from 'react'
import { useFetch } from '../api/useFetch'

// points, usual: what useFetch and useUsualChores return. { isShown, loading }.
export function useFirstLogTip(points, usual, userId) {
  // null until it is known. Then it stays for this visit: a first log does not take the tip
  // away, so no chore moves under the finger.
  const [isNew, setIsNew] = useState(null)

  const hasPoints = points.data?.members.some(({ id, points: own }) => id === userId && own > 0)
  const hasLogged = hasPoints || usual.hasOwnLogs
  const mustAsk = isNew === null && !hasLogged && points.data !== null && !usual.loading
  const streaks = useFetch(mustAsk ? '/household/streaks' : null, { refreshOnReturn: false })
  // Old streaks (changing) can be from before the first log.
  const mine = !streaks.changing && streaks.data?.members.find(({ id }) => id === userId)

  if (isNew === null && hasLogged) {
    setIsNew(false)
  } else if (isNew === null && mine) {
    setIsNew(mine.longest === 0)
  }

  return { isShown: isNew === true, loading: streaks.loading || streaks.changing }
}
