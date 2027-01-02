// "Where" in the log sheet: the whole home, a floor, or rooms one by one. For a chore with a list
// that is done in one of two bathrooms: which one.

import { useId } from 'react'
import { pointsFor, pointsText } from '../chores/chorePoints'
import ErrorMessage from '../messages/ErrorMessage'
import { useShowsPoints } from '../points/pointsShown'
import { fullRoomName, leftOutName } from '../rooms/placeText'
import { useHome } from '../rooms/useHome'
import { LAST_ROOMS, PICK_ROOMS } from './useWhere'

const MOST_LEFT_OUT = 3

// "Not the balcony or the garden.", or null: the rooms that the whole home or a floor leaves out (roomsOfChore.js), as
// "Pick rooms" has them.
function leftOutText({ id, rooms }, home) {
  const isFloor = id.startsWith('floor-')
  if (id !== 'home' && !isFloor) {
    return null
  }
  const leftOut = home.rooms.filter(
    (room) => !rooms.includes(room) && (!isFloor || room.floorId === rooms[0].floorId),
  )
  const names = [...new Set(leftOut.map(leftOutName))]
  if (names.length === 0) {
    return null
  }
  if (names.length > MOST_LEFT_OUT) {
    return `Not ${names.slice(0, 2).join(', ')} and ${names.length - 2} more.`
  }
  // en-GB: no comma before the "or".
  return `Not ${new Intl.ListFormat('en-GB', { type: 'disjunction' }).format(names)}.`
}

// "All 7 rooms, 1 pt each.", or "Downstairs living room, 1 pt." The names on a list can have other
// points, so a chore with a list has none here.
function roomsText(chore, { place, isEmpty }, quantity, home, showPoints) {
  const points = chore.hasOptions || !showPoints ? 0 : pointsFor(chore, null, quantity, 1)
  if (isEmpty) {
    return `Tap the rooms you did.${points > 0 ? ` Each gives ${pointsText(points)}.` : ''}`
  }
  const count = place.rooms.length
  if (count === 1) {
    // Its button can be far down, under the other floor.
    const name = fullRoomName(place.rooms[0], home)
    return points > 0 ? `${name}, ${pointsText(points)}.` : `${name}.`
  }
  const rooms = `${place.id === 'home' ? 'All ' : ''}${count} rooms`
  return points > 0 ? `${rooms}, ${pointsText(points)} each.` : `${rooms}.`
}

// where: what useWhere returns.
export default function WhereCard({ ref, chore, where, quantity }) {
  const home = useHome()
  const showPoints = useShowsPoints()
  const id = useId()
  // The rooms of last time show too, to see which ones and to change them.
  const isPicking = [PICK_ROOMS, LAST_ROOMS].includes(where.place?.id)

  return (
    <fieldset
      ref={ref}
      aria-describedby={where.problem ? `${id}-problem` : undefined}
      className="card mt-2 min-w-0"
    >
      <legend className="sr-only">Where</legend>
      <p aria-hidden="true" className="font-bold">
        Where
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {where.places.map((place) => (
          <Choice
            key={place.id}
            type="radio"
            name={`${id}-where`}
            checked={where.place?.id === place.id}
            onChange={() => where.choose(place.id)}
          >
            {place.name}
          </Choice>
        ))}
        {where.keepsLastRooms && (
          <span aria-hidden="true" className="choice invisible">
            Same as last time
          </span>
        )}
      </div>
      {/* The problem takes the place of the line, so nothing jumps. */}
      {!where.asksOne && !where.problem && (
        <output className="mt-2 block text-muted">
          {[
            roomsText(chore, where, quantity, home, showPoints),
            where.place && leftOutText(where.place, home),
          ]
            .filter(Boolean)
            .join(' ')}
        </output>
      )}
      <div id={`${id}-problem`} className="relative">
        <ErrorMessage text={where.problem} className="mt-2" />
      </div>
      {isPicking && <Rooms picked={where.place.rooms} onToggle={where.toggleRoom} />}
    </fieldset>
  )
}

// The rooms to tap, under the name of their floor in a home with floors.
function Rooms({ picked, onToggle }) {
  const { floors, rooms } = useHome()
  const id = useId()
  const groups = floors.length > 0 ? floors : [{ id: null, name: null }]

  return (
    <div className="mt-2 space-y-2">
      {groups.map((floor) => (
        <div
          key={floor.id}
          role={floor.name ? 'group' : undefined}
          aria-labelledby={floor.name ? `${id}-${floor.id}` : undefined}
        >
          {floor.name && (
            <p id={`${id}-${floor.id}`} className="text-sm font-bold break-words text-muted">
              {floor.name}
            </p>
          )}
          <div className="mt-1 flex flex-wrap gap-2">
            {rooms
              .filter((room) => room.floorId === floor.id)
              .map((room) => (
                <Choice
                  key={room.id}
                  type="checkbox"
                  checked={picked.includes(room)}
                  onChange={() => onToggle(room)}
                >
                  {room.name}
                </Choice>
              ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function Choice({ children, ...inputProps }) {
  return (
    <label className="choice max-w-full break-words">
      <input className="sr-only" {...inputProps} />
      {children}
    </label>
  )
}
