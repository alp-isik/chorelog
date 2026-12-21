// One person in the points list: their color and letters, their points for the
// picked period, and a bar. A screen reader reads the place of the people on
// the podium.

import { markOf } from '../people/markOf'
import PersonMark from '../people/PersonMark'

const PLACE_NAMES = { 1: '1st place', 2: '2nd place', 3: '3rd place' }

// top: the most points in the list. place: 1 to 3 on the podium.
export default function PointsRow({ member, members, top, isMe, place }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
      <PersonMark person={member} members={members} className="size-8" />
      {place && <span className="sr-only">{PLACE_NAMES[place]}</span>}
      {/* With large text, the name has no room beside the mark: it goes under it. */}
      <div className="min-w-0 flex-1 @max-[12rem]:basis-full">
        <div className="flex items-baseline justify-between gap-x-3 @max-[12rem]:flex-wrap">
          <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-lg">
            <span className="min-w-0 font-marker font-bold break-words">
              {member.username}
              {isMe && <span className="font-normal text-muted"> (you)</span>}
            </span>
            {/* A screen reader reads "1st place" already. */}
            {top > 0 && member.points === top && (
              <span
                aria-hidden={place ? true : undefined}
                className="-rotate-3 bg-sticky px-2 font-marker text-sm text-on-sticky"
              >
                Top
              </span>
            )}
          </p>
          <span className="shrink-0 font-bold">{member.points} pts</span>
        </div>
        <div
          aria-hidden="true"
          className="mt-1.5 h-4 overflow-hidden rounded-full border-2 border-ink"
        >
          <div
            className={`h-full ${markOf(member, members).fill}`}
            style={{ width: `${top > 0 ? (member.points / top) * 100 : 0}%` }}
          />
        </div>
      </div>
    </li>
  )
}
