// Who won each month that is over, the newest first: a few, and "Show more" for the
// months before. A tie has everyone who won. Someone who left stays, in grey.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { pointsText } from '../chores/chorePoints'
import { FoldIcon } from '../components/icons'
import LoadFailed from '../messages/LoadFailed'
import PersonMark from '../people/PersonMark'
import { today } from '../time/time'
import { monthText } from './words'
import CardHeading from '../components/CardHeading'

const FIRST_MONTHS = 3
const MORE_MONTHS = 12

// winners: the loaded /group/winners (useFetch). members: the people in the household, for
// their colors and letters.
export default function PastWinners({ winners, members }) {
  return (
    <section className="page-card pb-3">
      <CardHeading>Past winners</CardHeading>
      <Content winners={winners} members={members} />
    </section>
  )
}

function Content({ winners, members }) {
  if (winners.error) {
    return <LoadFailed error={winners.error} onRetry={winners.reload} />
  }
  if (winners.loading) {
    return <p className="mt-part text-muted">Loading…</p>
  }
  const { months, timeZone } = winners.data
  if (months.length === 0) {
    return <p className="mt-part text-muted">The first one shows here when this month is over.</p>
  }
  return <MonthList months={months} members={members} todayKey={today(timeZone)} />
}

function MonthList({ months, members, todayKey }) {
  const [count, setCount] = useState(FIRST_MONTHS)
  const rows = useRef([])

  // The button moves down or goes away: the focus goes to the first new month.
  function showMore() {
    flushSync(() => setCount(count + MORE_MONTHS))
    rows.current[count].focus({ preventScroll: true })
  }

  return (
    <>
      <ol aria-label="Past winners" className="@container mt-1 divide-y-2 divide-ink/15">
        {months.slice(0, count).map(({ month, points, winners }, index) => (
          <li
            key={month}
            ref={(row) => {
              rows.current[index] = row
            }}
            tabIndex={-1}
            className="flex flex-wrap items-end gap-x-3 py-2.5"
          >
            {/* With large text, the points go under the names: they have no room beside them. */}
            <div className="min-w-0 flex-1 @max-[14rem]:basis-full">
              <p className="text-muted">{monthText(month, todayKey)}</p>
              <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                {winners.map((winner) => (
                  <li key={winner.id} className="flex max-w-full min-w-0 items-center gap-2">
                    <PersonMark person={winner} members={members} />
                    <span className="min-w-0 font-marker text-lg leading-snug font-bold break-words">
                      {winner.username}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <span className="ml-auto font-bold">{pointsText(points)}</span>
          </li>
        ))}
      </ol>
      {months.length > count && (
        <button type="button" onClick={showMore} className="button-text mx-auto mt-2">
          Show more
          <FoldIcon open={false} />
        </button>
      )}
    </>
  )
}
