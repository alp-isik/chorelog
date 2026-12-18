// The home page in a household: this week's points, a search over the
// chores, and the chores to log (with your usual ones on top). Admins also
// set up the chores here: "Edit list" turns on edit mode (ChoreEditor), and
// "Done" in its place turns it off. A search with no match offers to add the
// chore, or says who can.
// The old admin addresses open edit mode, with the sheet for /admin/chores/new
// and /admin/chores/:id (location state from App.jsx).

import { useRef, useState } from 'react'
import { useLocation } from 'react-router'
import AddMissingChore from '../admin/AddMissingChore'
import ChoreEditor from '../admin/ChoreEditor'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import PageArt from '../art/PageArt'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import StatusMessage from '../components/StatusMessage'
import Toast from '../components/Toast'
import { PencilIcon } from '../components/icons'
import PointsBar from '../points/PointsBar'
import { USUAL_COUNT, USUAL_DAYS, usualChores } from '../profile/stats'
import ChoreList from '../tasks/ChoreList'
import { loggedText, undoneText } from '../tasks/logMessages'
import { matchesSearch } from '../tasks/search'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'
import { useStatusText } from '../useStatusText'

// "Your usual" (see usualChores): your top chores that are still in use. A
// chore archived since is left out, so it takes no place. Without the logs
// (they failed to load), there is no "Your usual".
function findUsualTasks(monthLogs, tasks, userId) {
  if (monthLogs.error) {
    return []
  }
  const myLogs = monthLogs.data.completions.filter((log) => log.user.id === userId)
  return usualChores(myLogs)
    .map((chore) => tasks.find((task) => task.id === chore.id))
    .filter((task) => task !== undefined)
    .slice(0, USUAL_COUNT)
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
  const heading = usePageTitle('Chores')
  const canEdit = isAdmin(user)
  const tasks = useFetch('/tasks')
  const points = useFetch('/group/points?period=week')
  // Loaded once: a log does not change "Your usual" until the next visit,
  // so no row moves under your finger.
  const monthLogs = useFetch(`/completions?days=${USUAL_DAYS}`, { refreshOnReturn: false })
  const message = useStatusText()
  const [search, setSearch] = useState('')
  const [editOn, setEditOn] = useState(location.state?.editing === true)
  // Read with the role, so a person who loses the admin role leaves edit mode.
  const editing = editOn && canEdit
  // The sheet that edit mode opens at the start (see ChoreSheet), or null.
  const [startSheet, setStartSheet] = useState(location.state?.sheet ?? null)
  const editSwitch = useRef(null)

  function handleLogged(completion) {
    message.showBriefly(loggedText(completion, user.group.timeZone))
    points.reload()
    // For who did it last today, in the row.
    tasks.refresh()
  }

  function handleUndone(completion) {
    message.showBriefly(undoneText(completion))
    points.reload()
    tasks.refresh()
  }

  // text: what was done in edit mode, when it needs a message.
  function handleEdited(text) {
    if (text) {
      message.showBriefly(text)
    }
    tasks.reload()
  }

  // The search now shows the new chore, with its Log button.
  function handleMissingAdded(task) {
    setSearch(task.name)
    handleEdited(`Added ${task.name}.`)
    heading.current.focus({ preventScroll: true })
  }

  function toggleEditing() {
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
    return <PointsBar members={points.data.members} userId={user.id} />
  }

  function choresContent() {
    if (tasks.error) {
      return <LoadFailed error={tasks.error} onRetry={tasks.reload} />
    }
    // The list waits for "Your usual" and the points bar above it, so no row
    // moves under a finger after it shows.
    if (tasks.loading || monthLogs.loading || points.loading) {
      return <p className="mt-4 text-muted">Loading chores…</p>
    }
    const allTasks = tasks.data.tasks
    if (editing) {
      return (
        <ChoreEditor
          tasks={allTasks}
          search={search}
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
    const shownTasks = allTasks.filter((task) => matchesSearch(task, search))
    if (shownTasks.length === 0) {
      return (
        <div className="mt-4">
          <p className="text-lg break-words text-muted">
            No chores match.
            {!canEdit && ` Ask ${adminNames(points.data?.members)} to add it.`}
          </p>
          {canEdit && <AddMissingChore name={search.trim()} onAdded={handleMissingAdded} />}
        </div>
      )
    }
    // "Your usual" waits while a search shows: it would show the same chores twice.
    const searching = search.trim() !== ''
    return (
      <ChoreList
        tasks={shownTasks}
        user={user}
        usualTasks={searching ? [] : findUsualTasks(monthLogs, allTasks, user.id)}
        onLogged={handleLogged}
        onUndone={handleUndone}
        onOptionAdded={tasks.reload}
      />
    )
  }

  // The search over the list, for everyone, and "Edit list" for admins.
  // A member sees no search while the chores load or when there are none.
  function listTools() {
    const hasChores = tasks.data?.tasks.length > 0
    if (!hasChores && !canEdit) {
      return null
    }
    return (
      <>
        {/* In edit mode the row stays in view, so "Done" is never far. */}
        <div
          className={
            editing
              ? 'edit-tools sticky top-[env(safe-area-inset-top)] z-10 -mx-5 mt-2 flex items-center gap-2 bg-board bg-(image:--grain) px-5 py-2'
              : 'mt-4 flex items-center gap-2'
          }
        >
          <input
            type="search"
            aria-label="Search chores"
            placeholder="Search chores"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="field-input min-w-0 flex-1"
          />
          {canEdit && (
            <button
              ref={editSwitch}
              type="button"
              onClick={toggleEditing}
              className={`button-outline flex h-12 shrink-0 items-center gap-1.5 ${editing ? 'border-marker bg-marker px-6 text-on-marker' : ''}`}
            >
              {!editing && <PencilIcon />}
              {editing ? 'Done' : 'Edit list'}
            </button>
          )}
        </div>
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
            <PageArt name="manage-toolbox" className="mx-auto" />
          ) : (
            <>
              <PageArt name="cat-stretch-day" className="day-only mx-auto" lazy />
              <PageArt name="cat-sleep-night" className="night-only mx-auto" lazy />
            </>
          )}
        </div>
      </AppHeader>
      <p className="mt-1 font-marker text-lg font-bold break-words">{user.group.name}</p>
      <h1 ref={heading} tabIndex={-1} className="font-marker text-4xl font-bold">
        Chores
      </h1>
      {pointsContent()}
      {listTools()}
      {choresContent()}

      <Toast text={message.text} />
    </main>
  )
}
