// Who did a chore last in the picked room or on the picked floor, on the line of its points
// (ChoreRow): "You, Linn, 3 days ago", "✓ You, 18:16" for today, or "1 of 2 bathrooms today". A narrow row
// leaves "here" out, as the heading says where, and with more names it has the short day: "You, Linn, 3 Dec".

import { daysAgoText, shortDayText } from '../time/time'
import { DoneRooms, PartToday, Words } from './DoneWords'
import { lastHere, lastLogOf, namesOfDay } from './lastHereLog'

// onlyToday: says nothing of an earlier day. isOfToday(log): see ChoreRow.
export default function LastHere({ task, rooms, onlyToday, user, isOfToday }) {
  const last = lastHere(task, rooms, isOfToday)
  if (onlyToday && !last?.doneToday) {
    return null
  }
  if (!last) {
    return (
      <Words>
        Never logged<span className="@max-[18rem]:hidden"> here</span>
      </Words>
    )
  }
  const { doneToday, lastDay, part, isEveryRoom } = last
  if (doneToday) {
    return <DoneRooms task={task} logs={doneToday} user={user} spoken="done here today by" />
  }
  if (part) {
    return <PartToday task={task} part={part} />
  }
  if (!lastDay) {
    return <Words>{isEveryRoom ? 'Room by room' : 'Only some rooms'}</Words>
  }
  return <LastDay logs={lastDay} user={user} spoken="last done here by" />
}

// The same for a chore of a picked group that has no rooms: only for an earlier day, as DoneToday has the
// one of today.
export function LastInGroup({ task, user }) {
  const last = lastLogOf(task)
  return last ? (
    <LastDay logs={[last]} user={user} spoken="last done by" />
  ) : (
    <Words>Never logged</Words>
  )
}

// Everybody who did it on the day of these logs. spoken: what a screen reader says before the names.
function LastDay({ logs, user, spoken }) {
  const names = namesOfDay(logs, user)
  const { timeZone } = user.group
  const [{ completedAt }] = logs
  return (
    <span className="flex max-w-full min-w-0 items-center gap-1">
      <span className="sr-only">, {spoken}</span>{' '}
      {/* With its comma, which goes too when the names are cut: alone, it would stand far off. */}
      <span className="truncate">{names.join(', ')},</span>{' '}
      <span className={names.length > 1 ? '@max-[18rem]:sr-only' : ''}>
        {daysAgoText(completedAt, timeZone)}
      </span>
      {names.length > 1 && (
        <span aria-hidden="true" className="hidden @max-[18rem]:inline">
          {shortDayText(completedAt, timeZone)}
        </span>
      )}
    </span>
  )
}
