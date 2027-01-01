// The chores of one picked place (ChoreList), such as a room: first the ones that belong to it, then the
// ones of the whole home. One tap logs only there, and each row says who did it last there.

import CategoryHeading from '../categories/CategoryHeading'
import { choresOfPlace } from '../rooms/roomViews'
import Cards from './Cards'
import ChoreRow from './ChoreRow'

// place: from pickedPlace. rowProps: see ChoreList.
export default function PlaceChores({ tasks, place, rowProps }) {
  const chores = choresOfPlace(tasks, place)
  const content = (
    <>
      <CategoryHeading name={place.name} artName={place.artName} picture={place.picture} />
      {chores.length > 0 && <PlaceRows chores={chores} rowProps={rowProps} />}
      {chores.length === 0 && <p className="text-lg text-muted">No chores here yet.</p>}
    </>
  )
  return <Cards cards={[{ id: 'place', rows: chores.length, content }]} isAlone />
}

// chores: lists of { task, rooms }. rooms: where one tap logs, or null for the ones that the chore says.
export function PlaceRows({ chores, rowProps: { newest, ...rowProps } }) {
  return (
    <ul className="card-rows divide-y-2 divide-ink/15">
      {chores.map(({ task, rooms }) => (
        // In another room it is another row: the check and Undo of a log stay in the room of the log.
        <ChoreRow
          key={`${task.id}-${rooms?.map(({ id }) => id).join('-')}`}
          task={newest(task)}
          hereRooms={rooms}
          {...rowProps}
        />
      ))}
    </ul>
  )
}
