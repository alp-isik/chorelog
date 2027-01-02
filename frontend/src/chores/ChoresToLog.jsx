// The chores to log on the Chores page, when there is one or more: what a search finds, or the chores of
// the picked view with "Your usual" on top. For an admin, "Add a chore" stands at the end.

import AddChore from '../admin/AddChore'
import { placeOfRooms } from '../admin/chorePlaces'
import { FoldIcon } from '../components/icons'
import { findChores, findPlaces, isPlaceName } from '../rooms/findPlaces'
import { NO_PLACE } from '../rooms/places'
import { floorView, pickedPlace } from '../rooms/roomViews'
import { useHome } from '../rooms/useHome'
import ChoreList from './ChoreList'
import FoundPlaces from './FoundPlaces'
import { NoChoreMatches } from './NoChores'

// The category that shows, for the add form, or null for none.
function pickedCategory(tasks, view) {
  return tasks.find((task) => task.category?.id === view)?.category ?? null
}

// Where a new chore starts: in the place that shows. A floor with more than one room does not say which,
// and the whole home of one room is not that room.
function placeOfNewChore(view, home) {
  if (view === 'home') {
    return { ...NO_PLACE, roomScope: 'home' }
  }
  const floor = home.floors.find((one) => floorView(one) === view)
  const rooms = floor
    ? home.rooms.filter(({ floorId }) => floorId === floor.id)
    : (pickedPlace(view, home)?.rooms ?? [])
  return placeOfRooms(rooms.length === 1 ? rooms : null)
}

// tasks: all chores of the household. members: its people, for who can add a chore. search: from
// useChoreSearch. view: which chores show (choreViews.js). canPick: false with one chore. usual: from
// useUsualChores. user, newTaskId, onNewShown, onLogged, onListChanged, onFocusLost: see ChoreList. onAdded
// gets a new chore, and onMissingAdded one added from a search with no match. onOpenPlace gets the view of a
// place that the search found.
export default function ChoresToLog({
  tasks,
  user,
  members,
  canEdit,
  search,
  view,
  canPick,
  usual,
  newTaskId,
  onNewShown,
  onLogged,
  onListChanged,
  onFocusLost,
  onAdded,
  onMissingAdded,
  onOpenPlace,
}) {
  const home = useHome()
  const { found, close } = findChores(tasks, search.filter, home)
  const hasClose = close.length > 0
  const shownTasks = hasClose ? close : found
  // With one chore there is no pick of a room.
  const foundPlaces = canPick ? findPlaces(search.filter, home) : []
  const placeResults = foundPlaces.length > 0 && (
    <FoundPlaces places={foundPlaces} onOpen={onOpenPlace} />
  )
  const noMatch = (
    <NoChoreMatches
      name={search.filter}
      tasks={tasks}
      isPlace={isPlaceName(search.filter, home)}
      foundPlaces={foundPlaces.length > 0}
      hasClose={hasClose}
      canEdit={canEdit}
      members={members}
      onAdded={onMissingAdded}
    />
  )
  if (shownTasks.length === 0) {
    return (
      <>
        {placeResults}
        {noMatch}
      </>
    )
  }
  // "Your usual" waits while a search shows: it would show the same chores twice.
  const usualTasks = usual.ids.map((id) => tasks.find((task) => task.id === id))
  return (
    <>
      {placeResults}
      <ChoreList
        tasks={shownTasks}
        user={user}
        view={view}
        usualTasks={search.filter ? [] : usualTasks}
        usualIsYours={usual.isYours}
        lastRooms={usual.lastRooms}
        onLogged={onLogged}
        onListChanged={onListChanged}
        onFocusLost={onFocusLost}
        newTaskId={newTaskId}
        onNewShown={onNewShown}
        isSearch={Boolean(search.filter)}
        isClose={hasClose}
      />
      {/* After a log of a close one, nothing is missing. */}
      {hasClose && search.text && noMatch}
      {canEdit && !search.filter && view !== 'stale' && (
        <AddChore
          tasks={tasks}
          category={pickedCategory(tasks, view)}
          place={placeOfNewChore(view, home)}
          onAdded={onAdded}
        />
      )}
      {!search.text && search.found && (
        <button type="button" onClick={search.showAll} className="button-text mx-auto mt-4">
          Show all chores
          <FoldIcon open={false} />
        </button>
      )}
    </>
  )
}
