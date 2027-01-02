// The streak of one person, the last 7 days that made it, and the prizes it won: your
// card on the Points page, and the sheet of a person. The API counts the days.

import CardHeading from '../components/CardHeading'
import Prizes from './Prizes'
import WeekStrip from './WeekStrip'
import { daysText, streakText } from './words'

const NOT_LOADED = { streak: 0, longest: 0, days: null }

// streak: { streak, longest, days } from /household/streaks, or undefined while it loads:
// then no day and no prize yet, in their full size, so nothing jumps. isInCard: the title is the one
// of the card around it.
export default function StreakAndPrizes({ streak: loaded, title, isInCard = false }) {
  const loading = loaded === undefined
  const { streak, longest, days } = loaded ?? NOT_LOADED
  const record = longest > streak && `Longest: ${daysText(longest)}`

  return (
    <div aria-busy={loading} className="@container">
      {isInCard ? (
        <CardHeading beside={record && <p>{record}</p>}>
          {/* On one line: with no room beside it, the longest streak goes under it. */}
          <span className="whitespace-nowrap">{title}</span>
        </CardHeading>
      ) : (
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 className="font-marker text-xl font-bold">{title}</h3>
          {record && <p className="text-muted">{record}</p>}
        </div>
      )}
      <p className={`text-lg ${isInCard ? 'mt-part' : 'mt-1'}`}>
        {loading ? 'Loading…' : streakText(loaded)}
      </p>
      <WeekStrip days={days} />
      <Prizes streak={streak} longest={longest} />
    </div>
  )
}
