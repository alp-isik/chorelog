// "9 rooms left" in "Not done in a while", on the line of the points of a chore that was done in the
// other rooms (ChoreRow), or the name of the last one: "Living room left". One tap logs them.

import { roomName } from '../rooms/placeText'
import { roomsLeftText } from '../rooms/roomsWord'
import { useHome } from '../rooms/useHome'
import { Words } from './DoneWords'

export default function RoomsLeft({ chore, rooms }) {
  const home = useHome()
  if (rooms.length > 1) {
    return <Words>{roomsLeftText(chore, rooms, home)}</Words>
  }
  // Next to a long name, "left" goes to a second line that does not show: the name needs the room.
  return (
    <span className="flex h-lh max-w-full min-w-0 flex-wrap overflow-hidden">
      <span className="sr-only">, </span>
      <span className="max-w-full truncate">{roomName(rooms[0], home)}</span>
      <span className="whitespace-pre"> left</span>
    </span>
  )
}
