// Admin: the list in edit mode on Chores, in a home with rooms. The same order as in the list to log
// from (HomeChores): the whole home, each floor with its rooms, then the categories. A floor and a
// room open their sheet from their heading. Under a room stand only its own chores, as one of every
// room is edited once, under the whole home.

import CategoryHeading from '../categories/CategoryHeading'
import Cards from '../chores/Cards'
import FloorHeading from '../chores/FloorHeading'
import { editByFloor } from '../rooms/choreGroups'
import { fullRoomName } from '../rooms/placeText'
import { floorView, REST, roomView } from '../rooms/roomViews'
import { AddChoreButton, AddFloorButton, AddRoomButton } from './AddButtons'
import EditPlaceButton from './EditPlaceButton'

// view: 'all', a floor (floorView), REST for what is on no floor, a room (roomView), 'home' or a category.
// rowsOf(chores, room) draws the rows of a room, and cardOf(group, level) gives the card (chores/Cards.jsx)
// of a category or the whole home. onAddChore(room), onOpen(sheet): see EditList. onShowWholeHome picks the
// whole home in the row.
export default function HomeEditor({
  chores,
  categories,
  home,
  view,
  rowsOf,
  cardOf,
  onAddChore,
  onOpen,
  onShowWholeHome,
}) {
  const { whole, floors, others } = editByFloor(chores, categories, home)
  const isAll = view === 'all'
  const showRest = isAll || view === REST
  const shownFloors = floors.filter((floor) => isAll || floorView(floor) === view)
  const hasFloors = shownFloors.some(({ name }) => name !== null)
  const picked = [whole, ...others].find(({ id }) => id === view)
  const pickedRoom = floors.flatMap(({ rooms }) => rooms).find((room) => roomView(room) === view)

  if (picked) {
    return <Cards cards={[cardOf(picked)]} isAlone />
  }
  if (pickedRoom) {
    return (
      <>
        <Cards cards={[roomCard(pickedRoom, 2, true)]} isAlone />
        {pickedRoom.inEveryRoom.length > 0 && (
          <button
            type="button"
            onClick={onShowWholeHome}
            className="button-text mt-1 font-normal text-muted"
          >
            <span className="min-w-0 break-words">{underWholeHome(pickedRoom.inEveryRoom)}</span>
          </button>
        )}
      </>
    )
  }

  // isPicked: it stands alone, so its name says the floor.
  function roomCard({ id, name, picture, choreRows, inEveryRoom }, level, isPicked = false) {
    const room = home.rooms.find((one) => one.id === id)
    const fullName = fullRoomName(room, home)
    const content = (
      <>
        <CategoryHeading
          name={isPicked ? fullName : name}
          artName={name}
          picture={picture}
          level={level}
        >
          <EditPlaceButton name={fullName} onEdit={() => onOpen({ mode: 'room', room })} />
        </CategoryHeading>
        {choreRows.length > 0 &&
          rowsOf(
            choreRows.map(({ chore }) => chore),
            isPicked ? null : room,
          )}
        <AddChoreButton headingName={fullName} onClick={() => onAddChore(room)} />
      </>
    )
    // The small rows of the list count too, so the room stands on the same side as there.
    return {
      id,
      place: roomView(room),
      rows: choreRows.length,
      smallRows: inEveryRoom.length,
      content,
    }
  }

  // With no id: all rooms of a home with one floor, or rooms on no floor (floorsWithRooms in
  // rooms/choreGroups.js).
  function floorSection({ id, name, rooms }) {
    const floor = home.floors.find((one) => one.id === id)
    return (
      <section key={id} className={name ? 'chore-parts pt-3' : 'chore-parts'}>
        {name && (
          <FloorHeading name={name}>
            {floor && (
              <EditPlaceButton
                name={name}
                onEdit={() => onOpen({ mode: 'floor', floor })}
                className="-mt-2"
              />
            )}
          </FloorHeading>
        )}
        {rooms.length > 0 && <Cards cards={rooms.map((room) => roomCard(room, name ? 3 : 2))} />}
        {(floor || !name) && (
          <AddRoomButton
            floorName={name}
            onClick={() => onOpen({ mode: 'room', floorId: floor?.id ?? null })}
          />
        )}
      </section>
    )
  }

  return (
    <div className="chore-parts">
      {showRest && <Cards cards={[cardOf(whole)]} />}
      {shownFloors.map(floorSection)}
      {isAll && <AddFloorButton onClick={() => onOpen({ mode: 'floor' })} />}
      {showRest && others.length > 0 && (
        <section className={hasFloors ? 'chore-parts pt-3' : 'chore-parts'}>
          {hasFloors && <FloorHeading name="Everything else" />}
          <Cards cards={others.map((category) => cardOf(category, hasFloors ? 3 : 2))} />
        </section>
      )}
    </div>
  )
}

// "Vacuum, Dust and 3 more are under Whole home"
function underWholeHome(choreRows) {
  const [first, second, ...rest] = choreRows.map(({ chore }) => chore.name)
  if (!second) {
    return `${first} is under Whole home`
  }
  const names =
    rest.length > 0 ? `${first}, ${second} and ${rest.length} more` : `${first} and ${second}`
  return `${names} are under Whole home`
}
