// The points on the Chores page: one bar, split into each person's share, with
// the names and points under it. The heading is a choice of the period (this
// week, this month or all time). A tap anywhere else on the note opens the
// Household page: its link covers the whole note.

import { Link } from 'react-router'
import { FoldIcon, ForwardIcon } from '../components/icons'
import { markOf } from '../people/markOf'
import ShareBar from '../people/ShareBar'
import './points-note.css'
import { EMPTY_TEXTS, NOTE_HEADINGS } from './words'

export default function PointsBar({ members, userId, period, onPeriodChange }) {
  const scorers = members.filter((member) => member.points > 0)
  const shares = scorers.map((member) => ({ person: member, amount: member.points }))

  return (
    <section
      aria-label="Points of everyone"
      className="points-note rounded-lg px-4 pt-1 pb-3 has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-4 has-[a:focus-visible]:outline-marker"
    >
      <span aria-hidden="true" className="note-pins" />
      <div className="flex items-center justify-between gap-3 px-2">
        {/* The select lies over its own text, so the arrow stands right after the words. */}
        <span className="relative z-1 flex min-h-11 min-w-0 items-center gap-1 rounded-lg font-bold has-focus-visible:outline-3 has-focus-visible:outline-marker">
          <span aria-hidden="true">{NOTE_HEADINGS[period]}</span>
          <FoldIcon open={false} />
          <select
            aria-label="Points of which period"
            value={period}
            onChange={(event) => onPeriodChange(event.target.value)}
            className="absolute inset-0 w-full cursor-pointer text-base opacity-0"
          >
            {Object.entries(NOTE_HEADINGS).map(([value, heading]) => (
              <option key={value} value={value}>
                {heading}
              </option>
            ))}
          </select>
        </span>
        <Link
          to="/household"
          aria-label="See all points"
          className="after:absolute after:inset-0 focus-visible:outline-none"
        >
          <ForwardIcon />
        </Link>
      </div>

      <ShareBar shares={shares} members={members} />

      {scorers.length === 0 && <p className="mt-2">{EMPTY_TEXTS[period]}</p>}
      {scorers.length > 0 && (
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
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
        </p>
      )}
    </section>
  )
}
