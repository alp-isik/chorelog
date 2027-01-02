// If this household shows points. An admin can hide them in the settings, for a home where a race
// hurts: then no page says a word about points, winners or prizes. The API counts and sends them all
// the same, so all of it is back when they show again. Every part that says points asks here.

import { useAuth } from '../auth/useAuth'

// user: with the household, as useAuth has it. Someone in no household yet will have points.
export function showsPoints(user) {
  return !user?.household?.pointsHidden
}

export function useShowsPoints() {
  return showsPoints(useAuth().user)
}

// For the question before someone leaves.
export function logsStayText(user) {
  return showsPoints(user) ? 'Your logs stay, but you leave the points list.' : 'Your logs stay.'
}
