// The period of the points: one pick on this phone for the note on Chores and
// the Points page, so both show the same numbers.

import { useState } from 'react'
import { keepPeriod, lastPeriod, PERIODS } from '../period/period'

export const POINTS_PERIOD = 'chorelog.pointsPeriod'
export const FIRST_POINTS_PERIOD = 'month'

// The note has the same list without "Pick dates": it has no room for date fields.
export const NOTE_PERIODS = Object.fromEntries(
  Object.entries(PERIODS).filter(([value]) => value !== 'range'),
)

// For the note, like useState: [period, pickPeriod]. The Points page has usePeriod.
export function useNotePeriod(userId) {
  const [period, setPeriod] = useState(() => {
    const remembered = lastPeriod(POINTS_PERIOD, userId)
    return Object.hasOwn(NOTE_PERIODS, remembered) ? remembered : FIRST_POINTS_PERIOD
  })

  function pickPeriod(value) {
    setPeriod(value)
    keepPeriod(POINTS_PERIOD, userId, value)
  }

  return [period, pickPeriod]
}
