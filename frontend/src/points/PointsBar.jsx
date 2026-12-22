// The points on the Chores page: one bar, split into each person's share, with
// the names and points under it. The heading is a choice of the period, the
// same one as on the Points page (pointsPeriod.js). A tap anywhere else on
// the note opens that page: its link covers the whole note.

import { Link } from 'react-router'
import { ForwardIcon, MoreIcon, TickIcon } from '../components/icons'
import WordSelect from '../components/WordSelect'
import PersonDot from '../people/PersonDot'
import ShareBar from '../people/ShareBar'
import './points-note.css'
import { NOTE_PERIODS } from './pointsPeriod'

// canLog: there is a chore to log. Before the first points, the note says how.
export default function PointsBar({ members, userId, period, onPeriodChange, canLog }) {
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
        <WordSelect
          label="Points of which period"
          choices={Object.entries(NOTE_PERIODS)}
          value={period}
          onPick={onPeriodChange}
          className="z-1"
        >
          {NOTE_PERIODS[period]}
        </WordSelect>
        <Link
          to="/points"
          aria-label="See all points"
          className="after:absolute after:inset-0 focus-visible:outline-none"
        >
          <ForwardIcon />
        </Link>
      </div>

      <ShareBar shares={shares} members={members} />

      {/* One line, like the names that come after the first log, so nothing jumps. */}
      {scorers.length === 0 && (
        <p className="mt-2">
          {canLog ? (
            <>
              Tap{' '}
              <span className="inline-block align-[-2px]">
                <TickIcon />
              </span>
              <span className="sr-only">the check</span> to log a chore,{' '}
              <span className="inline-block align-middle">
                <MoreIcon />
              </span>
              <span className="sr-only">the three dots</span> for yesterday.
            </>
          ) : (
            'No points yet.'
          )}
        </p>
      )}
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
