// The chores of one picked place (ChoreList), such as a room: first the ones that belong to it, then the
// ones of the whole home. One tap logs only there, and each row says who did it last there.

import CategoryHeading from '../categories/CategoryHeading'
import { choresOfPlace } from '../rooms/roomViews'
import Cards from './Cards'
import ChoreRow from './ChoreRow'

// place: from pickedPlace. rowProps: see ChoreList.
export default function PlaceChores({ chores, place, rowProps }) {
  const choreRows = choresOfPlace(chores, place)
  const content = (
    <>
      <CategoryHeading name={place.name} artName={place.artName} picture={place.picture} />
      {choreRows.length > 0 && <PlaceRows choreRows={choreRows} rowProps={rowProps} />}
      {choreRows.length === 0 && <p className="text-lg text-muted">No chores here yet.</p>}
    </>
  )
  return <Cards cards={[{ id: 'place', rows: choreRows.length, content }]} isAlone />
}

// choreRows: a list of { chore, rooms }. rooms: where one tap logs, or null for the ones that the chore says.
export function PlaceRows({ choreRows, rowProps: { newest, ...rowProps } }) {
  return (
    <ul className="card-rows divide-y-2 divide-ink/15">
      {choreRows.map(({ chore, rooms }) => (
        // In another room it is another row: the check and Undo of a log stay in the room of the log.
        <ChoreRow
          key={`${chore.id}-${rooms?.map(({ id }) => id).join('-')}`}
          chore={newest(chore)}
          hereRooms={rooms}
          {...rowProps}
        />
      ))}
    </ul>
  )
}
