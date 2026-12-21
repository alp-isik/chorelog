// The home page in a household: the household's name (a link to the Household
// page), the points (this month, or the period that this person picked last on
// this phone, here or on Points), one row of tools
// ("Show", the search behind its icon, and the pencil for admins), and the
// chores to log (with your usual ones on top). Admins also set up the chores
// here: the pencil ("Edit list") turns on edit mode (ChoreEditor), and "Done"
// in its place turns it off. A search with no match offers to add the chore,
// or says who can.
// After a log the search field is empty again, and the found chores stay, so
// Undo stays in view.
// The old admin addresses open edit mode, with the sheet for /admin/chores/new
// and /admin/chores/:id (location state from App.jsx).

import { useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router'
import AddMissingChore from '../admin/AddMissingChore'
import ChoreEditor from '../admin/ChoreEditor'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import PageArt from '../art/PageArt'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import Reloading from '../components/Reloading'
import StatusMessage from '../components/StatusMessage'
import { CloseIcon, ForwardIcon, PencilIcon, SearchIcon } from '../components/icons'
import { useKeptScroll, useKeptState } from '../keptPlace'
import { useMessages } from '../messages'
import { keepOnPhone, readFromPhone } from '../phoneMemory'
import PointsBar from '../points/PointsBar'
import { FIRST_POINTS_PERIOD, NOTE_PERIODS, POINTS_PERIOD } from '../points/pointsPeriod'
import ChoreList from '../tasks/ChoreList'
import { loggedText, undoneText } from '../tasks/logMessages'
import { matchesSearch } from '../tasks/search'
import { USUAL_COUNT, USUAL_DAYS, keepPlaces, usualChores } from '../tasks/usualChores'
import { ViewButton, ViewChoices } from '../tasks/ViewPicker'
import { choreViews } from '../tasks/choreViews'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

// The order of "Your usual", as chore ids, so a chore has the same place on the
// next visit.
const USUAL_ORDER = 'chorelog.usual'

// The ids of "Your usual" (see usualChores and keepPlaces), in their order. A
// chore archived since is left out, so it takes no place. While something
// loads, or without the logs (they failed to load), there is no "Your usual".
function findUsualIds(monthLogs, tasks, userId, lastOrder) {
  if (!monthLogs || !tasks) {
    return []
  }
  const myLogs = monthLogs.completions.filter((log) => log.user.id === userId)
  const usual = usualChores(myLogs).filter((chore) => tasks.some((task) => task.id === chore.id))
  return keepPlaces(usual, lastOrder).map((chore) => chore.id)
}

// "Kim or Sam": who can add a chore, for a member. members: the people in
// the household, or undefined when they did not load.
function adminNames(members = []) {
  const names = members.filter(isAdmin).map((member) => member.username)
  if (names.length === 0) {
    return 'an admin'
  }
  return new Intl.ListFormat('en', { type: 'disjunction' }).format(names)
}

export default function TasksPage() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const heading = usePageTitle('Chores')
  const canEdit = isAdmin(user)
  const tasks = useFetch('/tasks')
  const [pointsPeriod, setPointsPeriod] = useState(() => {
    const remembered = readFromPhone(POINTS_PERIOD, user.id)
    return Object.hasOwn(NOTE_PERIODS, remembered) ? remembered : FIRST_POINTS_PERIOD
  })
  const points = useFetch(`/group/points?period=${pointsPeriod}`)
  // Loaded once: a log does not change "Your usual" until the next visit,
  // so no row moves under your finger.
  const monthLogs = useFetch(`/completions?days=${USUAL_DAYS}`, { refreshOnReturn: false })
  const { showBriefly } = useMessages()
  // found: the search before the last log. Its chores stay until the person
  // types again or taps "Show all chores".
  const [search, setSearch] = useKeptState('search', { text: '', found: '' })
  const [searchOpen, setSearchOpen] = useKeptState('searchOpen', false)
  // What "Show" picked: 'all', 'stale' or the id of a category.
  const [view, setView] = useKeptState('view', 'all')
  const [viewsOpen, setViewsOpen] = useKeptState('viewsOpen', false)
  const viewChoices = useId()
  const [lastUsualOrder] = useState(() => readFromPhone(USUAL_ORDER, user.id) ?? [])
  const usualIds = findUsualIds(monthLogs.data, tasks.data?.tasks, user.id, lastUsualOrder)
  const [editOn, setEditOn] = useState(location.state?.editing === true)
  // Read with the role, so a person who loses the admin role leaves edit mode.
  const editing = editOn && canEdit
  // The sheet that edit mode opens at the start (see ChoreSheet), or null.
  const [startSheet, setStartSheet] = useState(location.state?.sheet ?? null)
  const editSwitch = useRef(null)
  const searchField = useRef(null)
  // The list waits for "Your usual" and the points bar above it, so no row
  // moves under a finger after it shows.
  const loading = tasks.loading || monthLogs.loading || points.loading
  useKeptScroll(!loading)

  // An old address opens edit mode once: the browser would keep the state, and
  // open it again after Back or a reload.
  const openedByAddress = location.state?.editing === true
  useEffect(() => {
    if (openedByAddress) {
      navigate('/', { replace: true })
    }
  }, [openedByAddress, navigate])

  // For the next visit. As a text, so it runs only when the order changes.
  const usualOrder = JSON.stringify(usualIds)
  useEffect(() => {
    if (usualOrder !== '[]') {
      keepOnPhone(USUAL_ORDER, user.id, JSON.parse(usualOrder))
    }
  }, [user.id, usualOrder])

  function pickPointsPeriod(value) {
    setPointsPeriod(value)
    keepOnPhone(POINTS_PERIOD, user.id, value)
  }

  // The points, and who did it last today in the row.
  function reloadList() {
    points.reload()
    tasks.reload()
  }

  function handleLogged(answer) {
    showBriefly(loggedText(answer, user))
    reloadList()
    // Only the search of this log: the person may have typed the next one.
    if (search.text.trim() !== '') {
      setSearch((current) =>
        current.text === search.text ? { text: '', found: search.text } : current,
      )
    }
  }

  function handleUndone(completion) {
    showBriefly(undoneText(completion))
    reloadList()
  }

  // text: what was done in edit mode, when it needs a message.
  function handleEdited(text) {
    if (text) {
      showBriefly(text)
    }
    tasks.reload()
  }

  // The search now shows the new chore, with its Log button. After a slow
  // save, a person who searches for something else is left alone.
  function handleMissingAdded(task) {
    handleEdited(`Added ${task.name}.`)
    setSearch((current) =>
      current.text === search.text ? { text: task.name, found: '' } : current,
    )
    if (document.activeElement !== searchField.current) {
      heading.current?.focus({ preventScroll: true })
    }
  }

  // Opens the field with the focus in it, or closes it and clears the search.
  // The button stays in its spot, with the cross while the field is open.
  function toggleSearch() {
    if (searchOpen) {
      setSearch({ text: '', found: '' })
      setSearchOpen(false)
      return
    }
    // Drawn at once, so the phone opens its keyboard for this tap.
    flushSync(() => setSearchOpen(true))
    searchField.current.focus({ preventScroll: true })
  }

  // The button goes away: the focus goes to the search field.
  function showAllChores() {
    setSearch({ text: '', found: '' })
    searchField.current.focus({ preventScroll: true })
  }

  function toggleEditing() {
    setSearch((current) => ({ ...current, found: '' }))
    setStartSheet(null)
    setEditOn((on) => !on)
  }

  function addFirstChore() {
    setStartSheet({ mode: 'new', categoryId: '' })
    setEditOn(true)
  }

  function emptyMessage() {
    if (!canEdit) {
      return (
        <p className="mt-4 text-lg break-words text-muted">
          No chores yet. Ask {adminNames(points.data?.members)} to add some.
        </p>
      )
    }
    return (
      <div className="mt-4 text-lg text-muted">
        No chores yet.
        <button
          type="button"
          onClick={addFirstChore}
          className="button-outline mt-3 block w-fit text-base text-ink"
        >
          Add the first one
        </button>
      </div>
    )
  }

  function pointsContent() {
    if (points.error) {
      return <LoadFailed error={points.error} onRetry={points.reload} />
    }
    if (points.loading) {
      return null
    }
    return (
      <div className="mt-5">
        <Reloading on={points.changing}>
          <PointsBar
            members={points.data.members}
            userId={user.id}
            period={pointsPeriod}
            onPeriodChange={pickPointsPeriod}
          />
        </Reloading>
      </div>
    )
  }

  function choresContent() {
    if (tasks.error) {
      return <LoadFailed error={tasks.error} onRetry={tasks.reload} />
    }
    if (loading) {
      return <p className="mt-4 text-muted">Loading chores…</p>
    }
    const allTasks = tasks.data.tasks
    if (editing) {
      return (
        <ChoreEditor
          tasks={allTasks}
          search={search.text}
          timeZone={user.group.timeZone}
          isOwner={user.role === 'owner'}
          initialSheet={startSheet}
          onChanged={handleEdited}
          onMissingAdded={handleMissingAdded}
          onFocusLost={() => editSwitch.current.focus({ preventScroll: true })}
        />
      )
    }
    if (allTasks.length === 0) {
      return emptyMessage()
    }
    const filter = search.text.trim() || search.found
    const shownTasks = allTasks.filter((task) => matchesSearch(task, filter))
    if (shownTasks.length === 0) {
      return (
        <div className="mt-4">
          <p className="text-lg break-words text-muted">
            No chores match.
            {!canEdit && ` Ask ${adminNames(points.data?.members)} to add it.`}
          </p>
          {canEdit && <AddMissingChore name={filter.trim()} onAdded={handleMissingAdded} />}
        </div>
      )
    }
    // "Your usual" waits while a search shows: it would show the same chores twice.
    const usualTasks = usualIds
      .slice(0, USUAL_COUNT)
      .map((id) => allTasks.find((task) => task.id === id))
    return (
      <>
        <ChoreList
          tasks={shownTasks}
          user={user}
          view={searchOpen ? 'all' : view}
          usualTasks={filter ? [] : usualTasks}
          onLogged={handleLogged}
          onUndone={handleUndone}
          onListChanged={reloadList}
        />
        {!search.text && search.found && (
          <button type="button" onClick={showAllChores} className="button-outline mt-4 w-full">
            Show all chores
          </button>
        )}
      </>
    )
  }

  // One row of tools over the list: "Show" (or the search field in its place),
  // the search icon, and for admins the pencil of edit mode. A member sees no
  // row while the chores load or when there are none.
  function listTools() {
    const allTasks = tasks.data?.tasks ?? []
    const hasChores = allTasks.length > 0
    if (!hasChores && !canEdit) {
      return null
    }
    // Edit mode has its own chips, and one chore needs no choice.
    const showViews = !editing && allTasks.length > 1
    const views = choreViews(allTasks)
    // A picked category that is gone after a reload shows all of them again.
    const pickedView = views.find((item) => item.id === view) ?? views[0]

    return (
      <>
        {/* In edit mode the row stays in view, so "Done" is never far. The
            row is as high as the field, so nothing jumps when it opens. With
            large text the buttons go onto a line of their own. */}
        <div
          className={
            editing
              ? 'edit-tools sticky top-[env(safe-area-inset-top)] z-10 -mx-5 mt-2 flex min-h-16 flex-wrap items-center gap-2 bg-board bg-(image:--grain) px-5 py-2'
              : 'mt-4 flex min-h-12 flex-wrap items-center gap-2'
          }
        >
          {searchOpen && (
            <input
              ref={searchField}
              type="search"
              aria-label="Search chores"
              placeholder="Search chores"
              value={search.text}
              onChange={(event) => setSearch({ text: event.target.value, found: '' })}
              className="field-input min-w-0 flex-1 basis-40"
            />
          )}
          {!searchOpen && showViews && (
            <ViewButton
              picked={pickedView}
              open={viewsOpen}
              onToggle={() => setViewsOpen((open) => !open)}
              choicesId={viewChoices}
            />
          )}
          <div className="ml-auto flex gap-2">
            {hasChores && (
              <button
                type="button"
                onClick={toggleSearch}
                aria-label={searchOpen ? 'Close search' : 'Search chores'}
                title={searchOpen ? 'Close search' : 'Search chores'}
                className="button-icon"
              >
                {searchOpen ? <CloseIcon /> : <SearchIcon />}
              </button>
            )}
            {canEdit && (
              <button
                ref={editSwitch}
                type="button"
                onClick={toggleEditing}
                aria-label={editing ? undefined : 'Edit list'}
                title={editing ? undefined : 'Edit list'}
                className={
                  editing
                    ? 'button-outline h-12 shrink-0 border-marker bg-marker px-6 text-on-marker'
                    : 'button-icon'
                }
              >
                {editing ? 'Done' : <PencilIcon />}
              </button>
            )}
          </div>
        </div>
        {showViews && !searchOpen && (
          <ViewChoices
            id={viewChoices}
            open={viewsOpen}
            views={views}
            picked={pickedView}
            onPick={setView}
          />
        )}
        {canEdit && <StatusMessage text={editing ? 'Edit mode is on.' : null} className="mt-2" />}
      </>
    )
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader>
        {/* The cat stretches by day and sleeps at night. In edit mode, the
            toolbox. The box keeps the cat's height, so nothing jumps. */}
        <div className="flex min-h-[110px] min-w-0 flex-1 items-center">
          {editing ? (
            <PageArt name="pages/manage-toolbox" className="mx-auto" />
          ) : (
            <>
              <PageArt name="cats/stretch-day" className="day-only mx-auto" lazy />
              <PageArt name="cats/sleep-night" className="night-only mx-auto" lazy />
            </>
          )}
        </div>
      </AppHeader>
      {/* 44 px high for a finger, with the words where a line of text would be. */}
      <Link
        to="/household"
        state={{ back: '/' }}
        className="-mt-1 -mb-2 flex w-fit max-w-full items-center gap-1 rounded-lg py-2 font-marker text-lg font-bold focus-visible:outline-3 focus-visible:outline-marker"
      >
        <span className="min-w-0 break-words">{user.group.name}</span>
        <ForwardIcon />
      </Link>
      <h1 ref={heading} tabIndex={-1} className="font-marker text-4xl font-bold">
        Chores
      </h1>
      {pointsContent()}
      {listTools()}
      {choresContent()}
    </main>
  )
}
