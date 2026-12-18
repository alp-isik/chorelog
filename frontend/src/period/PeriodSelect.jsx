// A period picked from the phone's own list, which lies over the words of the
// pick, so the arrow stands right after them.

import { FoldIcon } from '../components/icons'

// label: what the choice is for, for screen readers. choices: { value: words }.
export default function PeriodSelect({ label, choices, period, onPick, className }) {
  return (
    <span
      className={`relative flex min-h-11 min-w-0 items-center gap-1 rounded-lg font-bold has-focus-visible:outline-3 has-focus-visible:outline-marker ${className}`}
    >
      <span aria-hidden="true">{choices[period]}</span>
      <FoldIcon open={false} />
      <select
        aria-label={label}
        value={period}
        onChange={(event) => onPick(event.target.value)}
        className="absolute inset-0 w-full cursor-pointer text-base opacity-0"
      >
        {Object.entries(choices).map(([value, words]) => (
          <option key={value} value={value}>
            {words}
          </option>
        ))}
      </select>
    </span>
  )
}
