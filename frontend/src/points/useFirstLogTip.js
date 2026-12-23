// The tip on the note on Chores says how to log. It shows until this person has logged a
// chore in this household once, and never again: also not in a new month without points.
//
// The points on the note and the logs behind "Your usual" are there anyway, and mostly show a
// log of this person. Only when they do not, the streaks are asked: they count all logs.

import { useState } from 'react'
import { useFetch } from '../api/useFetch'

// points, usual: what useFetch and useUsualChores return. { isShown, loading, handleLogged }.
export function useFirstLogTip(points, usual, userId) {
  const [hasLogged, setHasLogged] = useState(false)
  // The points from before a log of this visit. The tip goes when the new ones are there, so
  // the names come in its place at once.
  const [pointsAtLog, setPointsAtLog] = useState(null)

  const hasPoints = points.data?.members.some(({ id, points: own }) => id === userId && own > 0)
  const justLogged = pointsAtLog !== null && points.data !== pointsAtLog
  // Kept for this visit: an undo does not bring the tip back.
  if (!hasLogged && (hasPoints || usual.hasOwnLogs || justLogged)) {
    setHasLogged(true)
  }

  const mustAsk = !hasLogged && points.data !== null && !usual.loading
  const streaks = useFetch(mustAsk ? '/group/streaks' : null, { refreshOnReturn: false })
  const mine = streaks.data?.members.find(({ id }) => id === userId)

  return {
    isShown: !hasLogged && mine?.longest === 0,
    loading: streaks.loading,
    handleLogged: () => setPointsAtLog(points.data),
  }
}
