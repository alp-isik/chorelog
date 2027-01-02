// What one tap gives, on the line of a chore (ChoreRow): "11 pts, 11 rooms". On a phone, who
// did it today needs the room: then only "11 pts", and always so next to "1 of 11 rooms today". With
// large text each has a line of its own.

import { pointsOfRooms, tapPointsLabel } from '../rooms/roomsOfChore'
import { useHome } from '../rooms/useHome'
import { pointsLabel } from './chorePoints'

// hereCount: how many rooms one tap logs in the picked room or on the picked floor, or null while
// none is picked. There the heading says where, and the row who did it last. saysCount: the row says the
// count all the same, in "Your usual". today: from howMuchToday.
export default function TapPoints({ chore, hereCount, saysCount, today }) {
  const home = useHome()
  if (hereCount && !saysCount) {
    return pointsLabel(chore, hereCount)
  }
  const label = hereCount ? pointsOfRooms(chore, hereCount) : tapPointsLabel(chore, home)
  const [points, rooms] = label.split(', ')
  return (
    <>
      {points}
      {rooms && !today?.part && (
        <span className={today ? '@min-[14rem]:@max-[24rem]:hidden' : ''}>, {rooms}</span>
      )}
    </>
  )
}
