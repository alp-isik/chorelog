// The points on the Chores page: a choice of the period, the same one as on the Points page
// (pointsPeriod.js), under it one bar, split into each person's share, and the names and
// points. With no points yet, only a line of text: an empty bar looks broken. A tap anywhere
// else on the note opens that page: its link covers the whole note.
// On a wide window it is a tall note at the side, with one line for each person.

import { Link } from 'react-router'
import { ForwardIcon, MoreIcon, TickIcon } from '../components/icons'
import WordSelect from '../components/WordSelect'
import PersonDot from '../people/PersonDot'
import PeopleNumbers from '../people/PeopleNumbers'
import ShareBar from '../people/ShareBar'
import './points-note.css'
import { isOver } from '../period/period'
import { NOTE_PERIODS } from './pointsPeriod'
import { EMPTY_TEXTS } from './words'

// showTip: this person is new here, and there is a chore to log (useFirstLogTip.js).
// winnerText: who won last month, or '' (useMonthWinner.js). isTall: at the side of a wide window.
export default function PointsBar({
  members,
  userId,
  period,
  onPeriodChange,
  showTip,
  winnerText,
  isTall = false,
}) {
  const scorers = members.filter((member) => member.points > 0)

  return (
    <section
      aria-label="Points of everyone"
      className={`points-note rounded-lg px-4 ${isTall ? 'note-tall pt-2 pb-5' : 'pt-1 pb-2'} has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-4 has-[a:focus-visible]:outline-marker`}
    >
      <span aria-hidden="true" className="note-pins" />
      {/* With large text, the arrow goes onto its own line. */}
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        {/* z-1: over the link that covers the note. The focus outline is on
            the paper of the note. */}
        <WordSelect
          label="Points of which period"
          choices={Object.entries(NOTE_PERIODS)}
          value={period}
          onPick={onPeriodChange}
          className="z-1 [--color-marker:var(--note-marker)]"
        >
          {NOTE_PERIODS[period]}
        </WordSelect>
        <Link
          to="/points"
          aria-label="See all points"
          className="ml-auto after:absolute after:inset-0 focus-visible:outline-none"
        >
          <ForwardIcon />
        </Link>
      </div>

      {scorers.length > 0 ? (
        <Shares
          members={members}
          scorers={scorers}
          userId={userId}
          showTip={showTip}
          isTall={isTall}
        />
      ) : (
        <NoPoints
          members={members}
          userId={userId}
          period={period}
          showTip={showTip}
          isTall={isTall}
        />
      )}

      {/* The link that covers the note opens Points, with all past winners. */}
      {winnerText && <p className="mt-1 font-bold break-words">{winnerText}</p>}
    </section>
  )
}

function numbersOf(people) {
  return people.map((person) => ({ person, amount: person.points }))
}

// The bar and the names, and for a new person the tip under them. The tip stays after their
// first log, until the page opens again, so the chores do not move up under the finger. Not when
// that log is the first one of all: the tip had this room then (NoPoints).
function Shares({ members, scorers, userId, showTip, isTall }) {
  const hasOthers = scorers.some(({ id }) => id !== userId)
  return (
    <>
      <ShareBar shares={numbersOf(scorers)} members={members} className="" />
      <PersonNumbers people={scorers} members={members} userId={userId} isTall={isTall} />
      {showTip && hasOthers && (
        <p className="mt-1">
          <LogTip />
        </p>
      )}
    </>
  )
}

// The names and points: all in one line, or on the tall note one line for each person.
function PersonNumbers({ people, members, userId, isTall }) {
  if (!isTall) {
    return (
      <PeopleNumbers
        numbers={numbersOf(people)}
        members={members}
        userId={userId}
        className="mt-1"
      />
    )
  }
  return (
    <ul className="mt-2 grid grid-cols-1 gap-1">
      {people.map((person) => (
        <li key={person.id} className="flex items-center gap-2">
          <PersonDot person={person} members={members} />
          <span className="min-w-0 flex-1 break-words">
            {person.username}
            {person.id === userId && <span className="text-muted"> (you)</span>}
          </span>{' '}
          <span className="font-bold tabular-nums">{person.points}</span>
        </li>
      ))}
    </ul>
  )
}

// The text has the room of the bar and the name that come with the first log.
function NoPoints({ members, userId, period, showTip, isTall }) {
  // The heading right over it says which period. Only a week or a month that is over gets no "yet".
  const text = EMPTY_TEXTS[isOver(period) ? period : 'all']
  const you = members.filter((member) => member.id === userId)
  return (
    <div className="grid grid-cols-1 items-center">
      <div aria-hidden="true" className="invisible [grid-area:1/1]">
        <ShareBar shares={[]} members={members} className="" />
        <PersonNumbers people={you} members={members} userId={userId} isTall={isTall} />
      </div>
      <p className="[grid-area:1/1]">{showTip ? <LogTip /> : text}</p>
    </div>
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
