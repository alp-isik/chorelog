// The period of the points: one pick on this phone for the note on Chores and
// the Household page, so both show the same numbers. A new phone starts on this
// month: a race that starts again is more fun than a total that never moves.

import { PERIODS } from '../period/period'

export const POINTS_PERIOD = 'chorelog.pointsPeriod'
export const FIRST_POINTS_PERIOD = 'month'

// The note has the same list without "Pick dates": it has no room for date fields.
export const NOTE_PERIODS = Object.fromEntries(
  Object.entries(PERIODS).filter(([value]) => value !== 'range'),
)
