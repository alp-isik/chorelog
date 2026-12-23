// The points on the Chores page: a choice of the period, the same one as on the Points page
// (pointsPeriod.js), one bar next to it, split into each person's share, and the names and
// points under it. A tap anywhere else on
// the note opens that page: its link covers the whole note.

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
  const isScorerOrYou = (member) => member.points > 0 || member.id === userId
  // Empty while the tip stands in the place of the names: a color with no name says nothing.
  const shares = showTip ? [] : scorers.map((member) => ({ person: member, amount: member.points }))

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

      {/* The tip stands in the place of the names, which come after the first log. It has their
          room, yours too, so then no chore moves under the finger and no line stays empty. */}
      {showTip && (
        <div className="mt-1 grid">
          <p className="[grid-area:1/1]">
            <LogTip />
          </p>
          <div aria-hidden="true" className="invisible [grid-area:1/1]">
            <Names people={members.filter(isScorerOrYou)} members={members} userId={userId} />
          </div>
        </div>
      )}
      {!showTip && scorers.length === 0 && <p className="mt-1">No points yet.</p>}
      {!showTip && scorers.length > 0 && (
        <div className="mt-1">
          <Names people={scorers} members={members} userId={userId} />
        </div>
      )}
      {/* The link that covers the note opens Points, with all past winners. */}
      {winnerText && <p className="mt-1 font-bold break-words">{winnerText}</p>}
    </section>
  )
}

// "Linn 8  You 2", each with their color.
function Names({ people, members, userId }) {
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1">
      {people.map((person) => (
        <span key={person.id} className="flex max-w-full min-w-0 items-center gap-1.5">
          <PersonDot person={person} members={members} />
          <span className="min-w-0 break-words">
            {person.id === userId ? 'You' : person.username} {person.points}
          </span>
        </span>
      ))}
    </p>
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
