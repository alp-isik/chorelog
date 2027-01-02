// The home page in a household: a row of tools (ListTools), the points (in the period that this
// person picked last on this phone, here or on Points), a row of places that says which
// chores show, and the chores to log, with your usual ones on top.
//
// Admins also set up the chores and the rooms here: the pencil ("Edit list") turns on edit mode
// (ChoreEditor), and crossed out it turns it off. The row of places and its pick stay the same.
// "Add a chore" at the end of the list needs no edit mode: a new person looks there first.
//
// On a wide window it is a board: the places stand at the side, under the menu (RoomsAtSide), and the
// points at the right, on a note, with the dinner of tonight under it (DinnerNote).

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import AddChore from '../admin/AddChore'
import { placeOfRooms } from '../admin/chorePlaces'
import ChoreEditor from '../admin/ChoreEditor'
import { useArchivedHere } from '../admin/useArchivedHere'
import { useNoChoresEver } from '../admin/useNoChoresEver'
import { useFetch } from '../api/useFetch'
import PageArt from '../art/PageArt'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import { useKeptScroll, useKeptState } from '../browser/keptPlace'
import { useIsWide } from '../browser/useIsWide'
import { useOpenTabTap } from '../browser/useOpenTabTap'
import { usePageTitle } from '../browser/usePageTitle'
import BoardNotes from '../chores/BoardNotes'
import ChoreList from '../chores/ChoreList'
import {
  editPlaces,
  isFilter,
  isInView,
  isWholePart,
  placeParts,
  viewOf,
} from '../chores/choreViews'
import FoundPlaces from '../chores/FoundPlaces'
import { findSpot, goToSpot } from '../chores/listSpot'
import ListTools from '../chores/ListTools'
import { NoChoreMatches, NoChoresYet } from '../chores/NoChores'
import { useLogEnd } from '../chores/notLogged'
import PlacePicker from '../chores/PlacePicker'
import RoomsAtSide from '../chores/RoomsAtSide'
import { useChoreSearch } from '../chores/useChoreSearch'
import { useEditMode } from '../chores/useEditMode'
import { usePlacePick } from '../chores/usePlacePick'
import { useUsualChores } from '../chores/useUsualChores'
import { useWaitForRooms } from '../chores/useWaitForRooms'
import { FoldIcon } from '../components/icons'
import Reloading from '../components/Reloading'
import DinnerNote from '../dinner/DinnerNote'
import { useDinner } from '../dinner/useDinner'
import AppHeader from '../layout/AppHeader'
import Corner from '../layout/Corner'
import Side from '../layout/Side'
import { loggedText } from '../logbook/logMessages'
import LoadFailed from '../messages/LoadFailed'
import { useMessages } from '../messages/messages'
import PointsBar from '../points/PointsBar'
import { useNotePeriod } from '../points/pointsPeriod'
import { showsPoints } from '../points/pointsShown'
import { useFirstLogTip } from '../points/useFirstLogTip'
import { useMonthWinner } from '../points/useMonthWinner'
import { NO_PLACE } from '../rooms/places'
import { findChores, findPlaces, isPlaceName } from '../rooms/findPlaces'
import { floorView, pickedPlace } from '../rooms/roomViews'
import { useHome } from '../rooms/useHome'
import '../layout/page-columns.css'

// The group that shows, for the add form, or null for none.
function pickedGroup(tasks, view) {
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

export default function ChoresPage() {
  const { user } = useAuth()
  const heading = usePageTitle('Chores')
  const canEdit = isAdmin(user)
  const tasks = useFetch('/tasks')
  const [pointsPeriod, setPointsPeriod] = useNotePeriod(user.id)
  const showPoints = showsPoints(user)
  const points = useFetch(showPoints ? `/group/points?period=${pointsPeriod}` : null)
  // The points have the people too. Without them, a member still reads who can add a chore.
  const household = useFetch(showPoints || canEdit ? null : '/group')
  const members = points.data?.members ?? household.data?.group.members
  const usual = useUsualChores(tasks.data?.tasks, user)
  const tip = useFirstLogTip(points, usual, user.id)
  const winner = useMonthWinner(user, points.data?.members.length)
  const { showBriefly } = useMessages()
  const isWide = useIsWide()
  const search = useChoreSearch({ hasFixedField: isWide })
  const isSearchInRow = search.isOpen && !isWide
  const home = useHome()
  // Which chores show (choreViews.js). Back keeps it, but a tap on the tab starts with all: a forgotten
  // pick would hide chores.
  const [view, setView] = useKeptState('view', 'all')
  // The picked place was picked while All was on, so All stays marked over it.
  const [isUnderAll, setIsUnderAll] = useKeptState('isUnderAll', false)
  const editMode = useEditMode(canEdit)
  // The chore that was added just now, until its row shows.
  const [newTaskId, setNewTaskId] = useState(null)
  const editSwitch = useRef(null)
  // What the list goes under when it scrolls: the row of places, or on a wide window a line at its start.
  const placeRow = useRef(null)
  const sideRooms = useRef(null)
  // How far all chores were scrolled when a place was picked, or null.
  const allScrollY = useRef(null)
  const dinner = useDinner(tasks.data?.tasks, user.group.timeZone, isWide)
  const noChoresEver = useNoChoresEver(tasks.data?.tasks, canEdit)
  // The list waits for "Your usual" and the points bar above it, so no row
  // moves under a finger after it shows.
  const noteLoading =
    points.loading || household.loading || usual.loading || tip.loading || winner.loading
  const restLoading = tasks.loading || noteLoading || noChoresEver.loading
  const waitsForRooms = useWaitForRooms(home.isLoading, restLoading)
  const loading = restLoading || waitsForRooms
  const archivedHere = useArchivedHere(tasks.data?.tasks ?? [], editMode.isOn ? view : 'all')
  // One chore needs no choice, but in edit mode the row has the way to the archived ones.
  const canPick = editMode.isOn
    ? tasks.data !== null && !noChoresEver.isEmpty
    : tasks.data?.tasks.length > 1
  const parts = placesInRow()
  // A search looks in all chores.
  const isAnyPlace = search.isOpen && !(editMode.isOn && isFilter(view))
  const shownView = isAnyPlace ? 'all' : viewOf(view, parts)
  const pick = usePlacePick({ parts, picked: shownView, isUnderAll, onPick: pickView })
  useKeptScroll(!loading)
  useOpenTabTap(reloadList)
  useLogEnd(user.id, reloadList)

  function placesInRow() {
    if (!canPick) {
      return []
    }
    return editMode.isOn
      ? placeParts(archivedHere.shownTasks, home, editPlaces(showPoints))
      : placeParts(tasks.data.tasks, home)
  }

  // The points, who won last month (a log can be for an older day), who did it last today in the
  // row, and the rooms.
  function reloadList() {
    points.reload()
    household.reload()
    winner.reload()
    tasks.reload()
    home.reload()
    dinner.reload()
  }

  // useLogEnd loads the list again, also for a log of another tab.
  function handleLogged(answer) {
    showBriefly(loggedText(answer, user, home))
    search.keepFound()
  }

  // text: what was done in edit mode, when it needs a message.
  function handleEdited(text) {
    if (text) {
      showBriefly(text)
    }
    tasks.reload()
  }

  // The new chore stands in its group, which can be far up the list: its row comes into view
  // (useNewInView), also when only another room or category showed. otherPlace: the heading that it
  // stands under, when the form in edit mode started with another one.
  function handleAdded(task, otherPlace) {
    const where = otherPlace ? ` It is under ${otherPlace}.` : ''
    handleEdited(`Added ${task.name}.${where}`)
    setNewTaskId(task.id)
    // In edit mode, a room has no row for a chore of the whole home.
    const hasNoRow =
      editMode.isOn && task.roomScope === 'home' && pickedPlace(shownView, home) !== null
    if (hasNoRow || !isInView(task, shownView, home)) {
      setView('all')
    }
  }

  // Added from a search with no match.
  function handleMissingAdded(task) {
    if (search.closeAfterAdd()) {
      handleAdded(task)
    } else {
      handleEdited(`Added ${task.name}.`)
    }
  }

  // A search looks in all chores, so a pick closes it, but not a filter of edit mode, which it looks
  // in. A place starts right under the row, and All goes on where it was. A place leaves All on, also one
  // that a search found. On a wide window the top row shows too: nothing sticks over the list.
  function pickView(id) {
    const { top } = placeRow.current.parentElement.getBoundingClientRect()
    const stuckTop = parseFloat(getComputedStyle(placeRow.current).top) || 0
    const listStart = isWide
      ? 0
      : Math.min(window.scrollY, Math.ceil(window.scrollY + top - stuckTop))
    if (shownView === 'all' && !search.isOpen) {
      allScrollY.current = window.scrollY
    }
    const keepsSearch = editMode.isOn && (id === 'all' || isFilter(id))
    flushSync(() => {
      if (search.isOpen && !keepsSearch) {
        search.toggle()
      }
      setView(id)
      setIsUnderAll((isUnderAll || shownView === 'all') && !isWholePart(id, parts))
    })
    const scrollY = id === 'all' ? (allScrollY.current ?? listStart) : listStart
    window.scrollTo({ top: scrollY, behavior: 'instant' })
  }

  function focusHeading() {
    heading.current?.focus({ preventScroll: true })
  }

  // The tapped button goes away with the list that it was in: the focus goes to that place in the row.
  function goToPlace(id) {
    pickView(id)
    const places = isWide ? sideRooms : placeRow
    places.current.querySelector(':checked').focus({ preventScroll: true })
  }

  function toggleEditing() {
    const spot = findSpot(placeRow.current)
    flushSync(() => {
      search.forgetFound()
      archivedHere.forget()
      // "Archived" and "No points" are only in edit mode.
      setView(tasks.data ? viewOf(view, placeParts(tasks.data.tasks, home)) : view)
      editMode.toggle()
    })
    goToSpot(spot, placeRow.current)
  }

  function pointsContent() {
    if (points.error) {
      return <LoadFailed error={points.error} onRetry={points.reload} />
    }
    if (noteLoading || !showPoints) {
      return null
    }
    return (
      <div className={isWide ? undefined : 'mt-part'}>
        <Reloading on={points.changing}>
          <PointsBar
            members={points.data.members}
            userId={user.id}
            period={pointsPeriod}
            onPeriodChange={setPointsPeriod}
            winnerText={winner.text}
            showTip={tip.isShown && tasks.data?.tasks.length > 0 && !editMode.isOn}
            isTall={isWide}
          />
        </Reloading>
      </div>
    )
  }

  function viewChoices() {
    if (!canPick) {
      return null
    }
    if (!isWide) {
      return <PlacePicker ref={placeRow} pick={pick} />
    }
    return (
      <>
        <div ref={placeRow} className="list-edge" />
        <Side>
          <RoomsAtSide ref={sideRooms} pick={pick} tasks={tasks.data.tasks} home={home} />
        </Side>
      </>
    )
  }

  // It waits for the points over it, so it does not move. In edit mode nobody logs.
  function dinnerContent() {
    if (loading || dinner.loading || !dinner.task || editMode.isOn) {
      return null
    }
    return (
      <DinnerNote
        key={dinner.task.id}
        task={dinner.task}
        yesterday={dinner.yesterday}
        user={user}
        onLogged={handleLogged}
        onListChanged={reloadList}
        onFocusLost={focusHeading}
      />
    )
  }

  function choresContent() {
    if (tasks.error) {
      return <LoadFailed error={tasks.error} onRetry={tasks.reload} />
    }
    if (loading) {
      return <p className="mt-group text-muted">Loading chores…</p>
    }
    const allTasks = tasks.data.tasks
    if (editMode.isOn) {
      return (
        <ChoreEditor
          tasks={allTasks}
          search={search.text}
          view={shownView}
          archivedHere={archivedHere}
          timeZone={user.group.timeZone}
          isOwner={user.role === 'owner'}
          initialSheet={editMode.startSheet}
          onChanged={handleEdited}
          onAdded={handleAdded}
          onMissingAdded={handleMissingAdded}
          newTaskId={newTaskId}
          onNewShown={() => setNewTaskId(null)}
          onShowWholeHome={() => goToPlace('home')}
          onFocusLost={() => editSwitch.current?.focus({ preventScroll: true })}
        />
      )
    }
    if (allTasks.length === 0) {
      return <NoChoresYet canEdit={canEdit} members={members} onAddFirst={editMode.addFirstChore} />
    }
    const { found, close } = findChores(allTasks, search.filter, home)
    const hasClose = close.length > 0
    const shownTasks = hasClose ? close : found
    // With one chore there is no pick of a room.
    const foundPlaces = canPick ? findPlaces(search.filter, home) : []
    const placeResults = foundPlaces.length > 0 && (
      <FoundPlaces places={foundPlaces} onOpen={goToPlace} />
    )
    const noMatch = (
      <NoChoreMatches
        name={search.filter}
        tasks={allTasks}
        isPlace={isPlaceName(search.filter, home)}
        foundPlaces={foundPlaces.length > 0}
        hasClose={hasClose}
        canEdit={canEdit}
        members={members}
        onAdded={handleMissingAdded}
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
    const usualTasks = usual.ids.map((id) => allTasks.find((task) => task.id === id))
    return (
      <>
        {placeResults}
        <ChoreList
          tasks={shownTasks}
          user={user}
          view={shownView}
          usualTasks={search.filter ? [] : usualTasks}
          usualIsYours={usual.isYours}
          lastRooms={usual.lastRooms}
          onLogged={handleLogged}
          onListChanged={reloadList}
          onFocusLost={focusHeading}
          newTaskId={newTaskId}
          onNewShown={() => setNewTaskId(null)}
          isSearch={Boolean(search.filter)}
          isClose={hasClose}
        />
        {/* After a log of a close one, nothing is missing. */}
        {hasClose && search.text && noMatch}
        {canEdit && !search.filter && shownView !== 'stale' && (
          <AddChore
            tasks={allTasks}
            category={pickedGroup(allTasks, shownView)}
            place={placeOfNewChore(shownView, home)}
            onAdded={handleAdded}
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

  // The cat stretches by day and sleeps at night. In edit mode, the toolbox.
  const art = editMode.isOn ? (
    <PageArt name="pages/manage-toolbox" />
  ) : (
    <>
      <PageArt name="cats/stretch-day" className="day-only" lazy />
      <PageArt name="cats/sleep-night" className="night-only" lazy />
    </>
  )

  return (
    <main className="board @container page page-with-tabs">
      <AppHeader art={art} />
      <div className="board-main">
        <ListTools
          heading={heading}
          hasChores={tasks.data?.tasks.length > 0}
          search={search}
          editMode={
            canEdit ? { isOn: editMode.isOn, onToggle: toggleEditing, button: editSwitch } : null
          }
          isWide={isWide}
        />
        <Corner />
        {/* An open search has the room of the points too: the keyboard covers half of the screen. */}
        {!isWide && !isSearchInRow && pointsContent()}
        {/* The row sticks as long as this part is in sight, and that is all of the list. 6px: the row
            would cover the focus ring of the search field. */}
        <div className={`${canPick ? 'place-list' : ''} ${isSearchInRow ? 'mt-[6px]' : ''}`}>
          {!loading && !tasks.error && viewChoices()}
          <Reloading on={tasks.changing || home.changing}>{choresContent()}</Reloading>
        </div>
      </div>
      {isWide && (
        <BoardNotes art={art}>
          {pointsContent()}
          {dinnerContent()}
        </BoardNotes>
      )}
    </main>
  )
}
