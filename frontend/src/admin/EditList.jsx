// Admin: the chores in edit mode (ChoreEditor), in the order of the picked view: by place, only the ones
// that a search or "No points" finds, or the ones not done in a while.

import CategoryHeading from '../categories/CategoryHeading'
import Cards from '../chores/Cards'
import { isJustCounted } from '../chores/chorePoints'
import CloseChores from '../chores/CloseChores'
import { lastLoggedIn, NONE_FOR_A_WHILE, notDoneInAWhile, whatWaits } from '../chores/lastLogged'
import StaleCards from '../chores/StaleCards'
import LoadFailed from '../messages/LoadFailed'
import { useShowsPoints } from '../points/pointsShown'
import { groupsOfHome, withEmptyCategories } from '../rooms/choreGroups'
import { findChores, isPlaceName } from '../rooms/findPlaces'
import { roomsInOneTap, tapPointsLabel } from '../rooms/roomsOfChore'
import { roomsLeftText } from '../rooms/roomsWord'
import { lastDoneText } from '../time/time'
import { AddChoreButton } from './AddButtons'
import AddChore from './AddChore'
import CategoryHeadingEditor from './CategoryHeadingEditor'
import { placeOfRooms } from './chorePlaces'
import HomeEditor from './HomeEditor'
import RoomsWay from './RoomsWay'

// tasks: the chores of the API. shownTasks: with the ones archived just now (useArchivedHere).
// categories: undefined until they have loaded. home: what useHome returns. view: see ChoreEditor, but not
// 'archived'. rowsOf(tasks, detail, room) draws the rows of some chores, and detail(task) gives the small text
// of a row. onOpen gets the sheet to open. onSaveCategory(category, changes), onDeleteCategory(category),
// onMissingAdded, onShowWholeHome: see ChoreEditor.
export default function EditList({
  tasks,
  shownTasks,
  categories,
  home,
  search,
  view,
  timeZone,
  rowsOf,
  onOpen,
  onSaveCategory,
  onDeleteCategory,
  onMissingAdded,
  onShowWholeHome,
}) {
  const showPoints = useShowsPoints()
  const detailOfRow = showPoints ? pointsDetail : lastDoneDetail

  // startsIn: { category, place }, what the form starts with, or nothing.
  function openNewChore(startsIn) {
    onOpen({ mode: 'new', ...startsIn })
  }

  function pointsDetail(task) {
    return tapPointsLabel(task, home)
  }

  function lastDoneDetail(task) {
    const rooms = whatWaits(task, home, timeZone)?.rooms
    return rooms
      ? roomsLeftText(task, rooms, home)
      : lastDoneText(lastLoggedIn(task, home), timeZone)
  }

  function listByLastLog() {
    const { logged, neverLogged } = notDoneInAWhile(
      findChores(shownTasks, search, home).found,
      home,
      timeZone,
    )
    if (logged.length === 0 && neverLogged.length === 0) {
      const isSearch = search.trim() !== ''
      return (
        <p className="mt-4 text-lg text-muted">
          {isSearch ? 'No chores match.' : NONE_FOR_A_WHILE}
        </p>
      )
    }
    const neverDetail = showPoints ? pointsDetail : () => null
    return (
      <div className="chore-parts">
        <StaleCards
          logged={logged}
          neverLogged={neverLogged}
          rowsOf={(stale, isLogged) => rowsOf(stale, isLogged ? lastDoneDetail : neverDetail)}
        />
      </div>
    )
  }

  function foundChores() {
    const { found, close } = findChores(
      shownTasks.filter(
        (task) => view !== 'noPoints' || isJustCounted(task, roomsInOneTap(task, home)),
      ),
      search,
      home,
    )
    if (found.length === 0) {
      return noMatch(close)
    }
    const groups = groupsOfHome(found, home)
    return (
      <Cards cards={groups.map((group) => cardOf(group, 2, false))} isAlone={groups.length === 1} />
    )
  }

  function listByPlace() {
    if (home.rooms.length > 0) {
      return (
        <HomeEditor
          tasks={shownTasks}
          categories={categories}
          home={home}
          view={view}
          rowsOf={(rowTasks, room) => rowsOf(rowTasks, detailOfRow, room)}
          cardOf={cardOf}
          onAddChore={(room) => openNewChore({ place: placeOfRooms([room]) })}
          onOpen={onOpen}
          onShowWholeHome={onShowWholeHome}
        />
      )
    }
    const shownCategories = withEmptyCategories(shownTasks, categories)
    const picked = shownCategories.find(({ id }) => id === view)
    if (picked) {
      return <Cards cards={[cardOf(picked)]} isAlone />
    }
    return (
      <div className="chore-parts">
        {home.error ? (
          <LoadFailed title="Your rooms did not load." error={home.error} onRetry={home.reload} />
        ) : (
          <RoomsWay />
        )}
        {shownTasks.length === 0 && <p className="mt-4 text-lg text-muted">No chores yet.</p>}
        {shownCategories.length > 0 && (
          <Cards
            cards={shownCategories.map((category) => cardOf(category))}
            isAlone={shownCategories.length === 1}
          />
        )}
        {shownCategories.length === 0 && <AddChoreButton onClick={() => openNewChore()} />}
      </div>
    )
  }

  function noMatch(close) {
    return (
      <div className="mt-4">
        {close.length > 0 ? (
          <CloseChores count={close.length}>{rowsOf(close, detailOfRow)}</CloseChores>
        ) : (
          <p className="text-lg text-muted">No chores match.</p>
        )}
        {view === 'all' && !isPlaceName(search, home) && (
          <AddChore tasks={tasks} name={search.trim()} onAdded={onMissingAdded} />
        )}
      </div>
    )
  }

  // A category, the whole home, or a place that a search found, as a card (chores/Cards.jsx).
  function cardOf(group, level = 2, canAdd = true) {
    // "Other" holds the chores with no category: it can't be edited or deleted.
    const isOther = group.id === 'none'
    const isCategory = !isOther && !group.place
    const content = (
      <>
        {isCategory ? (
          <CategoryHeadingEditor
            category={group}
            level={level}
            onSave={(changes) => onSaveCategory(group, changes)}
            onDelete={() => onDeleteCategory(group)}
          />
        ) : (
          <CategoryHeading name={group.name} picture={group.picture} level={level} />
        )}
        {group.tasks.length > 0 && rowsOf(group.tasks, detailOfRow)}
        {canAdd && (
          <AddChoreButton
            headingName={isOther ? undefined : group.name}
            onClick={() =>
              openNewChore({ category: isCategory ? group : null, place: group.place })
            }
          />
        )}
      </>
    )
    return {
      id: group.id,
      place: group.id,
      rows: group.tasks.length,
      isOnlyInEdit: group.tasks.length === 0,
      content,
    }
  }

  if (view === 'stale') {
    return listByLastLog()
  }
  // Only what was looked for: no empty category, and no button to add.
  return search.trim() !== '' || view === 'noPoints' ? foundChores() : listByPlace()
}
