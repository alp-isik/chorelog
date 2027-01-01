// The last 7 days as hand-drawn boxes on the chore chart, ticked on the
// days with a log, and with a dot on a day off without one. Today is the last box. 7 in a row, and with large text as
// many as fit.

import { dateInWords, noonOf } from '../time/time'

const EMPTY_WEEK = Array.from({ length: 7 }, () => ({ day: null, logged: false }))

function dayState({ logged, off }) {
  if (logged) {
    return ': logged'
  }
  return off ? ': off' : ': nothing logged'
}

// days: [{ day: '2026-12-08', logged, off }] from the API, or null while they load: then 7
// empty boxes, in their full size.
export default function WeekStrip({ days }) {
  return (
    <ol
      aria-label="The last 7 days"
      aria-hidden={days === null}
      className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(1.625rem,1fr))] gap-1"
    >
      {(days ?? EMPTY_WEEK).map(({ day, logged, off }, index) => (
        <li key={index} className="flex flex-col items-center gap-1">
          <svg viewBox="0 0 32 32" aria-hidden="true" className="w-full max-w-9">
            <path
              d="M4 5 L27 4 L28 27 L5 28 Z"
              className={logged ? 'fill-paper' : 'fill-none'}
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {off && !logged && <circle cx="16" cy="16" r="3.5" fill="currentColor" />}
            {logged && (
              <path
                d="M9 16 L14 22 L24 9"
                className="text-tick"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
          <span className="text-sm text-muted">
            {/* A no-break space keeps the line while the days load. */}
            {day ? dateInWords(noonOf(day), { weekday: 'short', timeZone: 'UTC' }) : '\u00a0'}
            <span className="sr-only">{dayState({ logged, off })}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}
