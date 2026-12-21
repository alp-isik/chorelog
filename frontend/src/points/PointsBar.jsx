// The points on the Chores page: one bar, split into each person's share, with
// the names and points under it. The heading is a choice of the period, the
// same one as on the Household page (pointsPeriod.js). A tap anywhere else on
// the note opens the Household page: its link covers the whole note.

import { Link } from 'react-router'
import { ForwardIcon } from '../components/icons'
import PersonDot from '../people/PersonDot'
import ShareBar from '../people/ShareBar'
import PeriodSelect from '../period/PeriodSelect'
import './points-note.css'
import { NOTE_PERIODS } from './pointsPeriod'
import { EMPTY_TEXTS } from './words'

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
        {/* z-1: over the link that covers the note. */}
        <PeriodSelect
          label="Points of which period"
          choices={NOTE_PERIODS}
          period={period}
          onPick={onPeriodChange}
          className="z-1"
        />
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
              <PersonDot person={member} members={members} />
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
