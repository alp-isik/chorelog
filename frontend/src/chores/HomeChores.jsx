// All chores of a home with rooms (ChoreList), by where they are done: the whole home, each floor with
// all of its rooms, then the categories, such as Laundry. A home with one floor has only the
// rooms. Under a room come its own chores, then the ones of the whole home as a block of small rows: the
// same ones stand under each room. With a floor picked, only that one shows, and with the rest picked, only
// what is on no floor.

import CategoryHeading from '../categories/CategoryHeading'
import { choresByFloor } from '../rooms/choreGroups'
import { floorView, REST, roomView } from '../rooms/roomViews'
import Cards from './Cards'
import FloorHeading from './FloorHeading'
import { PlaceRows } from './PlaceChores'
import SmallChoreRow from './SmallChoreRow'

// usual: the card of "Your usual" (Cards.jsx), or null. view: 'all', a floor (floorView) or REST. rowProps:
// see ChoreList.
export default function HomeChores({ tasks, home, usual, view, rowProps }) {
  const { whole, floors, others } = choresByFloor(tasks, home)
  const isAll = view === 'all'
  const showRest = isAll || view === REST
  const shownFloors = floors.filter((floor) => isAll || floorView(floor) === view)
  const hasFloors = shownFloors.some(({ name }) => name !== null)
  const listProps = { ...rowProps, isInAll: true }
  return (
    <>
      {/* Each one alone, so it stands over both columns, and the first rooms come up. */}
      {usual && <Cards cards={[usual]} />}
      {showRest && whole.length > 0 && (
        <Cards cards={whole.map((place) => cardOf(place, 2, listProps))} />
      )}
      {shownFloors.map(({ id, name, rooms }) => (
        <section key={id} className={name ? 'chore-parts pt-3' : 'chore-parts'}>
          {name && <FloorHeading name={name} />}
          <Cards
            cards={rooms.map((room) => ({
              ...cardOf(room, name ? 3 : 2, listProps),
              place: roomView(room),
            }))}
          />
        </section>
      ))}
      {/* Without a heading of the same size, Laundry would read as a room of the last floor. */}
      {showRest && others.length > 0 && (
        <section className={hasFloors ? 'chore-parts pt-3' : 'chore-parts'}>
          {hasFloors && <FloorHeading name="Everything else" />}
          <Cards cards={others.map((category) => cardOf(category, hasFloors ? 3 : 2, listProps))} />
        </section>
      )}
    </>
  )
}

// The whole home, a room or a category as a card (Cards.jsx). inEveryRoom: only of a room, see choresByFloor.
function cardOf({ id, name, picture, chores, inEveryRoom = [] }, level, rowProps) {
  return {
    id,
    place: id,
    rows: chores.length,
    smallRows: inEveryRoom.length,
    content: (
      <>
        <CategoryHeading name={name} picture={picture} level={level} />
        {chores.length > 0 && <PlaceRows chores={chores} rowProps={rowProps} />}
        {inEveryRoom.length > 0 && (
          <SmallRows chores={inEveryRoom} isUnderRows={chores.length > 0} rowProps={rowProps} />
        )}
        {chores.length + inEveryRoom.length === 0 && (
          <p className="pb-2 text-lg text-muted">No chores yet.</p>
        )}
      </>
    ),
  }
}

// Two next to each other where they fit, four in a wide card, and one with large text on a phone.
function SmallRows({ chores, isUnderRows, rowProps: { newest, ...rowProps } }) {
  return (
    <div
      className={`small-rows-box pb-1 ${isUnderRows ? 'border-t-2 border-ink/15 pt-1.5' : 'pt-2'}`}
    >
      <ul className="small-rows">
        {chores.map(({ task, rooms }) => (
          <SmallChoreRow key={task.id} task={newest(task)} rooms={rooms} {...rowProps} />
        ))}
      </ul>
    </div>
  )
}
