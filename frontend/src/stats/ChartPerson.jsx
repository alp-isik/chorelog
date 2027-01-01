// One person in the chart on History: their mark, name and number of chores, over their lines. The
// name is a button that covers the row: a tap shows only the logs of this person, a second tap those
// of everyone. Someone who left has no button, and their lines are grey.

import PersonMark from '../people/PersonMark'
import { HEIGHT, barsOf, hasDot, joinedAt, lineWords } from './chartShape'

// cameLater: they joined after the others. onPick: null when there is nothing to pick.
export default function ChartPerson({
  person,
  chart,
  places,
  members,
  isMe,
  isPicked,
  cameLater,
  onPick,
}) {
  const total = person.times.reduce((sum, times) => sum + times, 0)
  const isNotHere = cameLater && person.joinedOn > chart.to
  const joined = cameLater ? joinedAt(person, chart) : null
  const isWinner =
    chart.period === 'month' &&
    members.length > 1 &&
    chart.winners.some(({ userIds }) => userIds.includes(person.id))
  const lines = barsOf(person, chart, places)
  const color = person.color ? `var(--color-person-${person.color})` : 'var(--color-muted)'
  const nameClass = 'min-w-0 text-left font-marker text-lg font-bold break-words'
  const name = (
    <>
      {person.username}
      {isMe && (
        <>
          {' '}
          <span className="font-normal text-muted">(you)</span>
        </>
      )}
      {isWinner && (
        <>
          {' '}
          <span className="inline-block -rotate-3 bg-sticky px-2 text-sm font-normal text-on-sticky">
            Won
          </span>
        </>
      )}
    </>
  )

  return (
    <li className="chart-row" data-picked={isPicked || undefined} style={{ '--person': color }}>
      <PersonMark person={person} members={members} className="size-8" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          {onPick ? (
            <button
              type="button"
              aria-pressed={isPicked}
              onClick={() => onPick(isPicked ? null : person.id)}
              className={`${nameClass} after:absolute after:inset-0 focus-visible:outline-none`}
            >
              {name}
            </button>
          ) : (
            <span className={nameClass}>{name}</span>
          )}
          {isNotHere ? (
            <span className="text-muted">Not here yet</span>
          ) : (
            <span className="font-bold">{total === 1 ? '1 chore' : `${total} chores`}</span>
          )}
        </div>
        <div className="chart-floor">
          <svg viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
            <path className="chart-edge" d={lines} />
            <path className="chart-line" d={lines} />
          </svg>
          {chart.buckets.map(
            (bucket, index) =>
              hasDot(person, bucket, index) && (
                <i
                  key={bucket.from}
                  aria-hidden="true"
                  className="chart-dot"
                  style={{ left: `${places[index]}%` }}
                />
              ),
          )}
          {joined !== null && (
            <span className="chart-joined" style={{ right: `${100 - joined}%` }}>
              joined
            </span>
          )}
          <span className="sr-only">{lineWords(person, chart)}</span>
        </div>
      </div>
    </li>
  )
}
