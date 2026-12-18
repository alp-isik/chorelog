// The home page in a household: this week's points, a search over the
// chores, and the chores to log (with your usual ones on top). What the
// household logged in the last 7 days is on Stats. Admins also
// set up the chores here: "Edit list" turns on edit mode (ChoreEditor).
// The old admin addresses open edit mode, with the sheet for /admin/chores/new
// and /admin/chores/:id (location state from App.jsx).

import { useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { apiRequest } from '../api'
import ChoreEditor from '../admin/ChoreEditor'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import PageArt from '../art/PageArt'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import StatusMessage from '../components/StatusMessage'
import { PencilIcon } from '../components/icons'
import PointsBar from '../points/PointsBar'
import { USUAL_COUNT, USUAL_DAYS, usualChores } from '../profile/stats'
import ChoreList from '../tasks/ChoreList'
import LoggedToast from '../tasks/LoggedToast'
import { matchesSearch } from '../tasks/search'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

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

export default function TasksPage() {
  const { user } = useAuth()
  const location = useLocation()
  const heading = usePageTitle('Chores')
  const canEdit = isAdmin(user)
  const tasks = useFetch('/tasks')
  const points = useFetch('/group/points?period=week')
  // Loaded once: a log does not change "Your usual" until the next visit,
  // so no row moves under your finger.
  const monthLogs = useFetch(`/completions?days=${USUAL_DAYS}`)
  // The message after a log: { completion, undone, undoing, error }.
  // LoggedToast closes it after 8 seconds, unless it is kept open.
  const [message, setMessage] = useState(null)
  const [search, setSearch] = useState('')
  const [editOn, setEditOn] = useState(location.state?.editing === true)
  // Read with the role, so a person who loses the admin role leaves edit mode.
  const editing = editOn && canEdit
  // The sheet that edit mode opens at the start (see ChoreSheet), or null.
  const [startSheet, setStartSheet] = useState(location.state?.sheet ?? null)
  const editSwitch = useRef(null)

  // Changes the message only if it still shows that log: a new log may
  // have replaced it while the undo ran.
  function updateMessage(completionId, changes) {
    setMessage((current) => {
      if (current?.completion.id !== completionId) {
        return current
      }
      return { ...current, ...changes }
    })
  }

  function handleLogged(completion) {
    setMessage({ completion, undone: false, undoing: false, error: null })
    points.reload()
  }

  // Returns true when the log was undone.
  async function undoFromMessage() {
    const { id } = message.completion
    updateMessage(id, { undoing: true, error: null })
    try {
      await apiRequest(`/completions/${id}`, { method: 'DELETE' })
      updateMessage(id, { undone: true, undoing: false })
      points.reload()
      return true
    } catch (undoError) {
      updateMessage(id, { undoing: false, error: undoError.message })
      return false
    }
  }

  // The close button goes away with the message: the focus moves to the
  // page heading, without a jump to the top.
  function closeMessage() {
    setMessage(null)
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
      return <p className="mt-4 text-lg text-muted">No chores yet. Ask an admin to add some.</p>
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
          isOwner={user.role === 'owner'}
          initialSheet={startSheet}
          onChanged={tasks.reload}
          onFocusLost={() => editSwitch.current.focus({ preventScroll: true })}
        />
      )
    }
    if (allTasks.length === 0) {
      return emptyMessage()
    }
    const shownTasks = allTasks.filter((task) => matchesSearch(task, search))
    if (shownTasks.length === 0) {
      return <p className="mt-4 text-lg text-muted">No chores match.</p>
    }
    // "Your usual" waits while a search shows: it would show the same chores twice.
    const searching = search.trim() !== ''
    return (
      <ChoreList
        tasks={shownTasks}
        usualTasks={searching ? [] : findUsualTasks(monthLogs, allTasks, user.id)}
        onLogged={handleLogged}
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
        <div className="mt-4 flex items-center gap-2">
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
              aria-pressed={editing}
              className="button-outline flex h-12 shrink-0 items-center gap-1.5 aria-pressed:border-marker aria-pressed:bg-marker aria-pressed:text-on-marker"
            >
              <PencilIcon />
              Edit list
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

      <LoggedToast
        message={message}
        onUndo={undoFromMessage}
        onClose={closeMessage}
        onTimeUp={() => setMessage(null)}
      />
    </main>
  )
}
