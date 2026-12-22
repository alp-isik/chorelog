// The streak of one person, the last 7 days that made it, and the prizes it won: your
// card on the Points page, and the sheet of a person. The API counts the days.

import Prizes from './Prizes'
import WeekStrip from './WeekStrip'
import { daysText, streakText } from './words'

const LOADING = { streak: 0, longest: 0, days: null }

// streak: { streak, longest, days } from /group/streaks, or undefined while it loads:
// then no day and no prize yet, in their full size, so nothing jumps.
export default function StreakAndPrizes({ streak = LOADING, title, Heading, PrizesHeading }) {
  const loading = streak === LOADING

  return (
    <div aria-busy={loading}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <Heading className={`font-marker font-bold ${Heading === 'h2' ? 'text-2xl' : 'text-xl'}`}>
          {title}
        </Heading>
        {streak.longest > streak.streak && (
          <p className="text-muted">Longest: {daysText(streak.longest)}</p>
        )}
      </div>
      <p className="mt-1 text-lg">{loading ? 'Loading…' : streakText(streak.streak)}</p>
      <WeekStrip days={streak.days} />
      <Prizes streak={streak.streak} longest={streak.longest} Heading={PrizesHeading} />
    </div>
  )
}
