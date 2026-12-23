// The points on the Chores page: a choice of the period, the same one as on the Points page
// (pointsPeriod.js), one bar next to it, split into each person's share, and the names and
// points under it. A tap anywhere else on
// the note opens that page: its link covers the whole note.

import { useState } from 'react'
import { Link } from 'react-router'
import { ForwardIcon, MoreIcon, TickIcon } from '../components/icons'
import WordSelect from '../components/WordSelect'
import PersonDot from '../people/PersonDot'
import ShareBar from '../people/ShareBar'
import './points-note.css'
import { NOTE_PERIODS } from './pointsPeriod'

// showTip: this person never logged, and there is a chore to log (useFirstLogTip.js).
// winnerText: who won last month, or '' (useMonthWinner.js).
export default function PointsBar({
  members,
  userId,
  period,
  onPeriodChange,
  showTip,
  winnerText,
}) {
  const scorers = members.filter((member) => member.points > 0)
  const shares = scorers.map((member) => ({ person: member, amount: member.points }))
  // The tip stood under the names of the others. It keeps its room after the first log, so
  // no chore moves under the finger.
  const [hadTipLine, setHadTipLine] = useState(false)
  if (showTip && scorers.length > 0 && !hadTipLine) {
    setHadTipLine(true)
  }

  return (
    <section
      aria-label="Points of everyone"
      className="points-note rounded-lg @container px-4 pt-1 pb-2 has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-4 has-[a:focus-visible]:outline-marker"
    >
      <span aria-hidden="true" className="note-pins" />
      {/* With large text, the bar goes onto its own line. */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 pl-2">
        {/* z-1: over the link that covers the note. The focus outline is on the light paper
            also at night. */}
        <WordSelect
          label="Points of which period"
          choices={Object.entries(NOTE_PERIODS)}
          value={period}
          onPick={onPeriodChange}
          className="z-1 [--color-marker:var(--note-marker)]"
        >
          {NOTE_PERIODS[period]}
        </WordSelect>
        <ShareBar
          shares={shares}
          members={members}
          className="order-last basis-full @min-[15rem]:order-none @min-[15rem]:flex-1 @min-[15rem]:basis-0"
        />
        <Link
          to="/points"
          aria-label="See all points"
          className="ml-auto after:absolute after:inset-0 focus-visible:outline-none"
        >
          <ForwardIcon />
        </Link>
      </div>

      {/* One line, like the names that come after the first log, so nothing jumps. */}
      {scorers.length === 0 && <p className="mt-1">{showTip ? <LogTip /> : 'No points yet.'}</p>}
      {scorers.length > 0 && (
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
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
      {scorers.length > 0 && hadTipLine && (
        <p className={`mt-1 ${showTip ? '' : 'invisible'}`}>
          <LogTip />
        </p>
      )}
      {/* The link that covers the note opens Points, with all past winners. */}
      {winnerText && <p className="mt-1 font-bold break-words">{winnerText}</p>}
    </section>
  )
}

function LogTip() {
  return (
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
  )
}
