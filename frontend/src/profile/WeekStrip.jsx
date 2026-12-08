// The last 7 days as hand-drawn boxes on the chore chart, ticked on the
// days with a log. Today is the last box.

export default function WeekStrip({ days }) {
  return (
    <ol className="mt-3 grid grid-cols-7 gap-1.5">
      {days.map((day) => (
        <li key={day.key} className="flex flex-col items-center gap-1">
          <svg viewBox="0 0 32 32" aria-hidden="true" className="size-9">
            <path
              d="M4 5 L27 4 L28 27 L5 28 Z"
              className={day.logged ? 'fill-paper' : 'fill-none'}
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {day.logged && (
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
            {day.weekday}
            <span className="sr-only">{day.logged ? ': logged' : ': nothing logged'}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}
