// The sheet of a person on the Points page: their streak and prizes, and the 3 chores that
// gave them the most points in the picked period.

import { useFetch } from '../api/useFetch'
import { pointsText } from '../chores/chorePoints'
import Sheet from '../components/Sheet'
import LoadFailed from '../messages/LoadFailed'
import { PERIODS, periodText } from '../period/period'
import CountText from '../stats/CountText'
import StreakAndPrizes from './StreakAndPrizes'
import { EMPTY_TEXTS } from './words'

// query: the period, as part of the API address (usePeriod). streaks: the loaded
// /group/streaks (useFetch).
export default function PersonPointsSheet({ person, streaks, query, onClose }) {
  const top = useFetch(`/group/members/${person.id}/top-chores?${query}`)

  return (
    <Sheet title={person.username} onClose={onClose}>
      <div className="mt-2">
        {streaks.error ? (
          <LoadFailed
            title="The streak did not load."
            error={streaks.error}
            onRetry={streaks.reload}
          />
        ) : (
          <StreakAndPrizes
            streak={streaks.data?.members.find((member) => member.id === person.id)}
            title="Streak"
            Heading="h3"
            PrizesHeading="h3"
          />
        )}
      </div>
      <h3 className="mt-5 font-marker text-xl font-bold">Top chores</h3>
      <TopChores top={top} />
    </Sheet>
  )
}

// The room of 3 chores from the start: the sheet stands on the bottom of the screen, so a
// list that comes later would push all of it up.
function TopChores({ top }) {
  if (top.error) {
    return <LoadFailed error={top.error} onRetry={top.reload} />
  }
  return (
    <div className="min-h-41">
      {top.loading ? <p className="text-muted">Loading…</p> : <TopChoresList {...top.data} />}
    </div>
  )
}

function TopChoresList(data) {
  const { period, chores } = data
  if (chores.length === 0) {
    return <p className="text-muted">{EMPTY_TEXTS[period]}</p>
  }
  return (
    <>
      <p className="text-muted">{period === 'range' ? periodText(data) : PERIODS[period]}</p>
      <ol aria-label="Top chores" className="divide-y-2 divide-ink/15">
        {chores.map((chore) => (
          <li key={chore.id} className="flex flex-wrap items-baseline gap-x-3 py-2">
            <span className="min-w-[30%] flex-1 font-marker text-lg leading-snug font-bold break-words">
              {chore.name}
            </span>
            <CountText times={chore.times} className="text-muted" />
            <span className="font-bold">{pointsText(chore.points)}</span>
          </li>
        ))}
      </ol>
    </>
  )
}
