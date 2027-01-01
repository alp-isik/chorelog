// Admin: the chore list in edit mode on Chores. Each chore has a pencil and a button that archives it, and
// a box to pick it: what can be done with the picked ones stands under the list (PickedChores).
// They stand in the same order as in the list to log from, and each place ends with "Add a chore" for
// it. In a home with rooms, the floors and the rooms change here too (HomeEditor). A group that people
// made has edit and delete. The forms open in a sheet over the list, so the place in it stays.
//
// The row of places over the list (ChoresPage) picks the view: all chores, one place, the archived
// ones, the ones with no points, or the ones not done in a while (chores/lastLogged.js).

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useFetch } from '../api/useFetch'
import CategoryHeading from '../categories/CategoryHeading'
import Cards from '../chores/Cards'
import { isJustCounted } from '../chores/chorePoints'
import CloseChores from '../chores/CloseChores'
import { lastLoggedIn, NONE_FOR_A_WHILE, notDoneInAWhile, whatWaits } from '../chores/lastLogged'
import StaleCards from '../chores/StaleCards'
import LoadFailed from '../messages/LoadFailed'
import { editGroups, groupsOfHome } from '../rooms/choreGroups'
import { findChores, isPlaceName } from '../rooms/findPlaces'
import { useShowsPoints } from '../points/pointsShown'
import { roomsForChore, roomsInOneTap, tapPointsLabel } from '../rooms/roomsOfChore'
import { floorView } from '../rooms/roomViews'
import { roomsLeftText, sharedRoomsText } from '../rooms/roomsWord'
import { useHome } from '../rooms/useHome'
import { lastDoneText } from '../time/time'
import AddChore from './AddChore'
import { AddChoreButton } from './AddButtons'
import ArchivedChores from './ArchivedChores'
import CategoryHeadingEditor from './CategoryHeadingEditor'
import { placeOfRooms } from './chorePlaces'
import ChoreSheet from './ChoreSheet'
import EditRow from './EditRow'
import FloorSheet from './FloorSheet'
import HomeEditor from './HomeEditor'
import PickedChores from './PickedChores'
import RoomSheet from './RoomSheet'
import RoomsWay from './RoomsWay'
import { useListChanges } from './useListChanges'

// view: which chores show (choreViews.js). archivedHere: from useArchivedHere.
// initialSheet: a sheet to open at the start, or null (see ChoreSheet).
// onChanged loads the chores again, and gets a message when one says what was done.
// onAdded gets a new chore, and the heading that it stands under when that is not the one of the button.
// onMissingAdded gets the chore added from a search with no match.
// newTaskId: the chore that was added just now, or null. Its row comes into view, and then
// onNewShown runs. onShowWholeHome picks the whole home in the row.
// onFocusLost moves the focus on when the focused button went away with its row or heading.
export default function ChoreEditor({
  tasks,
  search,
  view,
  archivedHere,
  timeZone,
  isOwner,
  initialSheet,
  onChanged,
  onAdded,
  onMissingAdded,
  newTaskId,
  onNewShown,
  onShowWholeHome,
  onFocusLost,
}) {
  const categories = useFetch('/categories')
  const home = useHome()
  // Of a chore (see ChoreSheet), or { mode: 'room', room, floorId } and { mode: 'floor', floor }.
  const [sheet, setSheet] = useState(initialSheet)
  const { shownTasks, isArchived } = archivedHere
  const { floors, rooms } = home
  // A room or a floor was saved, and the list does not show it yet.
  const isPlaceSaved = useRef(false)
  const [pickedIds, setPickedIds] = useState([])
  const list = useRef(null)
  const lastPickedRow = useRef(null)
  // The picked ones were changed, and the list does not show it yet.
  const isPickedSaved = useRef(false)

  const showPoints = useShowsPoints()

  function moveLostFocus() {
    if (document.activeElement === document.body) {
      onFocusLost()
    }
  }

  // The heading that opened the sheet goes away with its room.
  const handleHomeLoaded = useEffectEvent(() => {
    if (isPlaceSaved.current) {
      isPlaceSaved.current = false
      moveLostFocus()
    }
  })
  useEffect(() => {
    handleHomeLoaded()
  }, [floors, rooms])

  // The row with the focus can go away: to another room, or out of "No points".
  const handleTasksLoaded = useEffectEvent(() => {
    if (isPickedSaved.current) {
      isPickedSaved.current = false
      moveLostFocus()
    }
  })
  useEffect(() => {
    handleTasksLoaded()
  }, [tasks])

  // What is picked is what shows: a chore that leaves the list on the screen, with another place, a search or
  // the archive, loses its tick.
  const dropHiddenPicks = useEffectEvent(() => {
    const shows = (id) => list.current.querySelector(`[data-pick="${id}"]`) !== null
    if (!pickedIds.every(shows)) {
      setPickedIds(pickedIds.filter(shows))
    }
  })
  useLayoutEffect(() => {
    dropHiddenPicks()
  })

  // For a change of both: a deleted category moves its chores to "Other".
  function reloadAll(message) {
    onChanged(message)
    categories.reload()
  }

  const { save, archive, archivePicked, bringBack, saveCategory, deleteCategory } = useListChanges({
    archivedHere,
    reloadAll,
    onFocusLost,
  })

  function togglePick(task, row) {
    lastPickedRow.current = row
    setPickedIds((ids) =>
      ids.includes(task.id) ? ids.filter((id) => id !== task.id) : [...ids, task.id],
    )
  }

  // The button that had the focus goes away with the last tick: it goes back to the list, near the last tap.
  function handlePickedSaved(saved) {
    isPickedSaved.current = true
    flushSync(() =>
      setPickedIds((ids) => ids.filter((id) => !saved.some((task) => task.id === id))),
    )
    if (document.activeElement !== document.body) {
      return
    }
    if (lastPickedRow.current?.isConnected) {
      lastPickedRow.current.focus({ preventScroll: true })
    } else {
      onFocusLost()
    }
  }

  // A slow save closes only its own sheet: the person may have closed it, and
  // type in the next one.
  function closeSheet(savedSheet) {
    setSheet((current) => (current === savedSheet ? null : current))
  }

  // group: one with no room, the whole home, or nothing.
  function openNewChore(group) {
    const hasNoGroup = !group || group.place || group.id === 'none'
    setSheet({ mode: 'new', group: hasNoGroup ? null : group, place: group?.place })
  }

  function openNewChoreIn(room) {
    setSheet({ mode: 'new', place: placeOfRooms([room]) })
  }

  // A chore of a room that went can move to another group.
  function handlePlaceSaved(message) {
    isPlaceSaved.current = true
    closeSheet(sheet)
    home.reload()
    reloadAll(message)
  }

  // Somebody else can have taken out the room of the button that opened it.
  function closePlaceSheet() {
    flushSync(() => setSheet(null))
    moveLostFocus()
  }

  function handleAdded(task, otherPlace) {
    closeSheet(sheet)
    // The save may have made a group.
    categories.reload()
    onAdded(task, otherPlace)
  }

  function handleSaved(name, movedTo) {
    closeSheet(sheet)
    // The groups too: the save may have made one.
    reloadAll(movedTo ? `Saved ${name}. It is under ${movedTo} now.` : `Saved ${name}.`)
  }

  // The pencil that opened the sheet goes away with its row.
  function handleDeleted(name) {
    flushSync(() => closeSheet(sheet))
    reloadAll(`Deleted ${name}.`)
    onFocusLost()
  }

  // room: the one that the rows stand under, between other rooms. A new chore of two bathrooms comes
  // into view under the first one that shows.
  function rowsOf(rowTasks, detail, room = null) {
    const isShown = ({ floorId }) => view === 'all' || floorView({ id: floorId }) === view
    const isHere = (task) => !room || roomsForChore(task, home).find(isShown).id === room.id
    return (
      <ul className="card-rows divide-y-2 divide-ink/15">
        {rowTasks.map((task) => (
          <EditRow
            key={task.id}
            task={task}
            detail={detail(task)}
            sharedRooms={sharedRoomsText(task, home)}
            onEdit={() => setSheet({ mode: 'edit', taskId: task.id })}
            isArchived={isArchived(task.id)}
            isPicked={pickedIds.includes(task.id)}
            onPick={(row) => togglePick(task, row)}
            onArchive={() => archive(task)}
            onBringBack={() => bringBack(task)}
            isNew={task.id === newTaskId && isHere(task)}
            onShown={onNewShown}
          />
        ))}
      </ul>
    )
  }

  // The archived chores, the ones not done in a while, or the places.
  function content() {
    if (view === 'archived') {
      return <ArchivedChores search={search} isOwner={isOwner} save={save} />
    }
    if (view === 'stale') {
      return listByLastLog()
    }
    // Only what was looked for: no empty group, and no button to add.
    return search.trim() !== '' || view === 'noPoints' ? foundChores() : listByPlace()
  }

  function pointsDetail(task) {
    return tapPointsLabel(task, home)
  }

  const detailOfRow = showPoints ? pointsDetail : lastDoneDetail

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
      <Cards
        cards={groups.map((group) => groupCard(group, 2, false))}
        isAlone={groups.length === 1}
      />
    )
  }

  function listByPlace() {
    const categoryList = categories.data?.categories
    if (rooms.length > 0) {
      return (
        <HomeEditor
          tasks={shownTasks}
          categories={categoryList}
          home={home}
          view={view}
          rowsOf={(rowTasks, room) => rowsOf(rowTasks, detailOfRow, room)}
          groupCard={groupCard}
          onAddChore={openNewChoreIn}
          onOpen={setSheet}
          onShowWholeHome={onShowWholeHome}
        />
      )
    }
    const groups = editGroups(shownTasks, categoryList)
    const picked = groups.find(({ id }) => id === view)
    if (picked) {
      return <Cards cards={[groupCard(picked)]} isAlone />
    }
    return (
      <div className="chore-parts">
        {home.error ? (
          <LoadFailed title="Your rooms did not load." error={home.error} onRetry={home.reload} />
        ) : (
          <RoomsWay />
        )}
        {shownTasks.length === 0 && <p className="mt-4 text-lg text-muted">No chores yet.</p>}
        {groups.length > 0 && (
          <Cards cards={groups.map((group) => groupCard(group))} isAlone={groups.length === 1} />
        )}
        {groups.length === 0 && <AddChoreButton onClick={() => openNewChore()} />}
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

  // group: with no room, or the whole home.
  function groupCard(group, level = 2, canAdd = true) {
    // "Other" holds the chores with no group: it can't be edited or deleted.
    const isOther = group.id === 'none'
    const content = (
      <>
        {isOther || group.place ? (
          <CategoryHeading name={group.name} picture={group.picture} level={level} />
        ) : (
          <CategoryHeadingEditor
            category={group}
            level={level}
            onSave={(changes) => saveCategory(group, changes)}
            onDelete={() => deleteCategory(group)}
          />
        )}
        {group.tasks.length > 0 && rowsOf(group.tasks, detailOfRow)}
        {canAdd && (
          <AddChoreButton
            groupName={isOther ? undefined : group.name}
            onClick={() => openNewChore(group)}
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

  function openSheet() {
    const props = { home, onSaved: handlePlaceSaved, onClose: closePlaceSheet }
    if (sheet.mode === 'room') {
      return <RoomSheet room={sheet.room} floorId={sheet.floorId} {...props} />
    }
    if (sheet.mode === 'floor') {
      return <FloorSheet floor={sheet.floor} {...props} />
    }
    return (
      <ChoreSheet
        sheet={sheet}
        tasks={tasks}
        timeZone={timeZone}
        categories={categories}
        onAdded={handleAdded}
        onSaved={handleSaved}
        onDeleted={handleDeleted}
        onListChanged={() => onChanged()}
        onClose={() => setSheet(null)}
      />
    )
  }

  // On a wide window the first card starts on the line of every other page, as in ChoreList.
  return (
    <div ref={list} className="mt-part wide:mt-near">
      {content()}
      {view !== 'archived' && shownTasks.length > 0 && (
        <PickedChores
          picked={shownTasks.filter(({ id }) => pickedIds.includes(id))}
          categories={categories}
          onArchive={archivePicked}
          onSaved={handlePickedSaved}
          onChanged={reloadAll}
        />
      )}
      {sheet && openSheet()}
    </div>
  )
}
