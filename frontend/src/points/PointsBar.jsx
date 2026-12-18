// This month's points on the tasks page: one bar, split into each person's
// share, with the names and points under it. A tap opens the Household page.

import { Link } from 'react-router'
import { ForwardIcon } from '../components/icons'
import { markOf } from '../people/markOf'
import ShareBar from '../people/ShareBar'
import './points-note.css'

export default function PointsBar({ members, userId }) {
  const scorers = members.filter((member) => member.points > 0)
  const shares = scorers.map((member) => ({ person: member, amount: member.points }))

  return (
    <Link
      to="/household"
      className="points-note mt-5 block rounded-lg px-4 py-3 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-marker"
    >
      <span aria-hidden="true" className="note-pins" />
      <span className="flex items-center justify-between gap-3 px-2">
        <span className="font-bold">Points this month</span>
        <ForwardIcon />
        <span className="sr-only">See all points</span>
      </span>

      <ShareBar shares={shares} members={members} />

      {scorers.length === 0 && <span className="mt-2 block">No points yet this month.</span>}
      {scorers.length > 0 && (
        <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {scorers.map((member) => (
            <span key={member.id} className="flex max-w-full min-w-0 items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`size-3 shrink-0 rounded-full border-2 border-current ${markOf(member, members).fill}`}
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
