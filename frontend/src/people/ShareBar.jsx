// One bar, split into each person's share in their color (markOf.js).
// The ink lines between the parts keep them apart, so the fills need no
// contrast with each other. The names and numbers are in the text under it.

import { markOf } from './markOf'

// shares: [{ person, amount }].
export default function ShareBar({ shares, members, className = 'mt-2' }) {
  const total = shares.reduce((sum, share) => sum + share.amount, 0)

  return (
    <span
      aria-hidden="true"
      className={`flex h-4 divide-x-2 divide-current overflow-hidden rounded-full border-2 border-current ${className}`}
    >
      {shares.map(({ person, amount }) => (
        <span
          key={person.id}
          className={markOf(person, members).fill}
          style={{ width: `${(amount / total) * 100}%` }}
        />
      ))}
    </span>
  )
}
