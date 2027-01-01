// Rooms in a list, each with what was done there last, by whom and when. A tap opens the page of
// the room.

import RowLink from '../components/RowLink'
import { daysAgoText, makeTimeFormat } from '../time/time'
import { columnStart } from './columnStart'

// "Vacuum by Nora, yesterday", and the time for today: "Vacuum by Nora, 22:25". Who lives alone reads only "Vacuum, yesterday".
function lastText(last, { user, livesAlone }) {
  if (!last) {
    return 'Nothing logged yet.'
  }
  const isYou = last.userId === user.id
  const by = isYou && livesAlone ? '' : ` by ${isYou ? 'you' : last.username}`
  const { timeZone } = user.group
  const day = daysAgoText(last.completedAt, timeZone)
  const when =
    day === 'today' ? makeTimeFormat(undefined, timeZone).format(new Date(last.completedAt)) : day
  return `${last.taskName}${by}, ${when}`
}

// rooms: from GET /rooms/stats. floorName: null in a home with one floor.
export default function RoomList({ rooms, floorName, user, livesAlone }) {
  return (
    <ul className="wide-list mt-near divide-y-2 divide-ink/15">
      {rooms.map((room, index) => (
        <li key={room.id} {...columnStart(index, rooms.length)} className="py-1">
          <RowLink
            to={`/history/rooms/${room.id}`}
            state={{ roomName: room.name, floorName, back: '/history/rooms' }}
          >
            <span className="block font-marker text-lg font-bold break-words">{room.name}</span>{' '}
            <span className="block break-words text-muted">
              {lastText(room.last, { user, livesAlone })}
            </span>
          </RowLink>
        </li>
      ))}
    </ul>
  )
}
