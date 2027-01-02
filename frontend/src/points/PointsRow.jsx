// One person in the points list: their color and letters, their points for the
// picked period with a bar, and their streak of now. A tap anywhere on the row opens
// their prizes and top chores: the button is the name, and it covers the row. A screen
// reader reads the place of the people on the podium.

import { pointsText } from '../chores/chorePoints'
import { ForwardIcon } from '../components/icons'
import { markOf } from '../people/markOf'
import PersonMark from '../people/PersonMark'
import { daysText, streakText } from './words'

const PLACE_NAMES = { 1: '1st place', 2: '2nd place', 3: '3rd place' }

// top: the most points in the list. place: 1 to 3 on the podium. streak: { streak, days } from
// /household/streaks, or undefined when it is not there (yet): the line keeps its room.
export default function PointsRow({ member, members, top, isMe, place, streak, onOpen }) {
  // Alone, nobody is ahead of anybody.
  const isTop = members.length > 1 && top > 0 && member.points === top
  const hasEnd = member.points > 0 && member.points < top

  return (
    <li className="relative flex flex-wrap items-center gap-x-3 gap-y-1 py-3 has-[button:focus-visible]:outline-3 has-[button:focus-visible]:outline-marker">
      <PersonMark person={member} members={members} className="size-8" />
      {place && <span className="sr-only">{PLACE_NAMES[place]}</span>}
      {/* With large text, the name has no room beside the mark: it goes under it. */}
      <div className="min-w-0 flex-1 @max-[12rem]:order-last @max-[12rem]:basis-full">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          {/* The points go under a name before a word of it breaks. "Top" is in the button, so on a small
              phone it stands beside "(you)", under the name. A screen reader reads "1st place" in place
              of it. */}
          <span className="flex min-w-0 flex-[1_1_min-content] flex-wrap items-baseline gap-x-3">
            <button
              type="button"
              onClick={() => onOpen(member)}
              aria-label={`${member.username}${isMe ? ' (you)' : ''}, prizes and top chores`}
              aria-haspopup="dialog"
              className="min-w-0 text-left font-marker text-lg font-bold break-words after:absolute after:inset-0 focus-visible:outline-none"
            >
              {member.username}
              {isMe && <span className="font-normal text-muted"> (you)</span>}
              {isTop && (
                <>
                  {' '}
                  <span
                    aria-hidden="true"
                    className="inline-block -rotate-3 bg-sticky px-2 text-sm font-normal text-on-sticky"
                  >
                    Top
                  </span>
                </>
              )}
            </button>
            {member.daysOff > 0 && (
              <span className="whitespace-nowrap text-muted">{daysText(member.daysOff)} off</span>
            )}
          </span>
          <span className="shrink-0 font-bold">{pointsText(member.points)}</span>
        </div>
        <div
          aria-hidden="true"
          className="mt-1.5 h-4 overflow-hidden rounded-full border-2 border-ink"
        >
          {/* The ink line at its end shows where a light color stops. */}
          <div
            className={`box-content h-full border-ink ${hasEnd ? 'border-r-2' : ''} ${markOf(member, members).fill}`}
            style={{ width: `${top > 0 ? (member.points / top) * 100 : 0}%` }}
          />
        </div>
        <p className="mt-1 text-muted">{streak === undefined ? '\u00a0' : streakText(streak)}</p>
      </div>
      <span className="-mr-1 @max-[12rem]:ml-auto">
        <ForwardIcon />
      </span>
    </li>
  )
}
