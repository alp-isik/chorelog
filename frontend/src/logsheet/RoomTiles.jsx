// "Which bathroom?" in the log sheet: a tile for each one, and one for both. A tap logs it. Each
// says what it gives, and when it was done last: maybe the other one is due.

import { pointsFor, pointsLabel, pointsText } from '../chores/chorePoints'
import ErrorMessage from '../messages/ErrorMessage'
import { useShowsPoints } from '../points/pointsShown'
import { roomKindName } from '../rooms/kindName'
import { daysAgoText } from '../time/time'

// The line under the title, over the tiles. dayText: see pickedDayText.
export function WhichRoom({ roomKind, dayText }) {
  return (
    <p className="text-muted">
      <span className="font-bold text-ink">Which {roomKindName(roomKind)}?</span> Tap one to log it
      {dayText}.
    </p>
  )
}

// places, problem: see useWhere. quantity: the picked amount. onTap gets the place.
export default function RoomTiles({ task, timeZone, places, quantity, busy, problem, onTap }) {
  const showPoints = useShowsPoints()

  function lastDay({ rooms }) {
    if (rooms.length > 1) {
      return null
    }
    const last = task.lastByRoom?.find(({ roomId }) => roomId === rooms[0].id)
    return last ? daysAgoText(last.completedAt, timeZone) : null
  }

  function worth({ rooms }) {
    if (!showPoints) {
      return null
    }
    const points = pointsFor(task, null, quantity, rooms.length)
    return points === 0 ? pointsLabel(task, rooms.length) : pointsText(points)
  }

  return (
    <>
      <div className="relative">
        <ErrorMessage text={problem} className="mb-2" />
      </div>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(8rem,40%)),1fr))] gap-2">
        {places.map((place) => {
          const day = lastDay(place)
          const names = [place.name, worth(place), day && `last ${day}`].filter(Boolean)
          return (
            <li key={place.id} className={place.rooms.length > 1 ? 'col-span-full' : ''}>
              <button
                type="button"
                onClick={() => onTap(place)}
                aria-disabled={busy}
                aria-label={names.join(', ')}
                className="name-tile"
              >
                <span className="min-w-0">
                  <span className="block break-words">{place.name}</span>
                  <span className="block font-sans text-base/tight font-normal text-muted">
                    {[worth(place), day].filter(Boolean).join(', ')}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
