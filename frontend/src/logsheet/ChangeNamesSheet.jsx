// Admin: the sheet that only changes the names on the list of a chore, from its form (EditChoreForm).
// It is the log sheet with the pencil always on: it logs nothing, and "Done" goes back to the form.

import { ofOneRoom } from '../chores/chorePoints'
import { roomsInOneTap } from '../rooms/roomsOfChore'
import { useHome } from '../rooms/useHome'
import SheetWithNames from './SheetWithNames'
import { editText } from './sheetWords'
import SteadyLine from './SteadyLine'
import { useNameList } from './useNameList'

// onListChanged loads the chores again after a change to the list.
export default function ChangeNamesSheet({ chore, timeZone, onListChanged, onClose }) {
  // Only for the points on the names: in rooms, a name gives those of one room.
  const roomCount = roomsInOneTap(chore, useHome())
  const shownChore = roomCount > 0 ? ofOneRoom(chore) : chore
  const list = useNameList(shownChore, {
    isFixed: shownChore.hasOptions && !shownChore.membersAddOptions,
    startsEditing: true,
    onListChanged,
  })

  return (
    <SheetWithNames
      chore={chore}
      shownChore={shownChore}
      timeZone={timeZone}
      list={list}
      roomCount={roomCount}
      line={!list.nothingToPick && <SteadyLine shown={editText(list)} others={[]} bold={false} />}
      footer={
        <button type="button" onClick={onClose} className="button-primary min-h-12">
          Done
        </button>
      }
      onListChanged={onListChanged}
      onClose={onClose}
    />
  )
}
