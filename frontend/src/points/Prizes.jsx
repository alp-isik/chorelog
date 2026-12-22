// The prizes for days in a row, and how far the streak is on the way to the
// next one. After a broken streak the bar starts again, and the prizes stay.

import Rosette from '../art/Rosette'
import { prizesFor } from './prizeDays'

// streak: the days in a row now. longest: the most there ever were. Heading: 'h2' or 'h3'.
export default function Prizes({ streak, longest, Heading }) {
  const { prizes, next } = prizesFor(longest)
  const won = prizes.filter((prize) => prize.state === 'won').length

  return (
    <>
      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-3">
        <Heading className="font-marker text-xl font-bold">Prizes</Heading>
        <p className="text-muted">
          {won} of {prizes.length}
        </p>
      </div>
      {/* 6 in a row, and with large text as many as fit. */}
      <ol
        aria-label="Prizes"
        className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(2.5rem,1fr))] justify-items-center gap-y-2"
      >
        {prizes.map(({ days, state }) => (
          <li key={days} className="w-full px-0.5">
            <Rosette days={days} state={state} />
            <span className="sr-only">
              {days} days in a row: {state === 'won' ? 'won' : 'not yet'}
            </span>
          </li>
        ))}
      </ol>
      {next === null ? (
        <p className="mt-3 font-bold">Every prize is won.</p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-x-3">
          <p className="font-bold">Next: {next} days</p>
          <div
            aria-hidden="true"
            className="h-4 min-w-8 flex-1 overflow-hidden rounded-full border-2 border-ink"
          >
            <div
              className={`h-full bg-sticky ${streak > 0 ? 'border-r-2 border-ink' : ''}`}
              style={{ width: `${(streak / next) * 100}%` }}
            />
          </div>
          <p className="text-muted">{next - streak} to go</p>
        </div>
      )}
    </>
  )
}
