// This week's points on the tasks page: one bar, split into each person's
// share, with the names and points under it. A tap opens the Household page.

import { Link } from 'react-router'
import './points-note.css'

// The ink lines between the parts keep them apart, so the fills need no
// contrast with each other. After 4 people the colors come round again;
// the names under the bar are in the same order.
const SHARE_COLORS = ['bg-marker', 'bg-tick', 'bg-sticky', 'bg-paper']

export default function PointsBar({ members, userId }) {
  const scorers = members.filter((member) => member.points > 0)
  const total = scorers.reduce((sum, member) => sum + member.points, 0)

  return (
    <Link
      to="/household"
      className="points-note mt-5 block rounded-lg px-4 py-3 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-marker"
    >
      <span aria-hidden="true" className="note-pins" />
      <span className="flex items-center justify-between gap-3 px-2">
        <span className="font-bold">Points this week</span>
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="size-6 fill-none stroke-current stroke-[2.5] [stroke-linecap:round] [stroke-linejoin:round]"
        >
          <path d="M9 5 L16 12 L9 19" />
        </svg>
        <span className="sr-only">See all points</span>
      </span>

      <span
        aria-hidden="true"
        className="mt-2 flex h-4 divide-x-2 divide-current overflow-hidden rounded-full border-2 border-current"
      >
        {scorers.map((member, index) => (
          <span
            key={member.id}
            className={SHARE_COLORS[index % SHARE_COLORS.length]}
            style={{ width: `${(member.points / total) * 100}%` }}
          />
        ))}
      </span>

      {scorers.length === 0 && <span className="mt-2 block">No points yet this week.</span>}
      {scorers.length > 0 && (
        <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {scorers.map((member, index) => (
            <span key={member.id} className="flex max-w-full min-w-0 items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`size-3 shrink-0 rounded-full border-2 border-current ${SHARE_COLORS[index % SHARE_COLORS.length]}`}
              />
              <span className="min-w-0 break-words">
                {member.id === userId ? 'You' : member.username} {member.points}
              </span>
            </span>
          ))}
        </span>
      )}
    </Link>
  )
}
