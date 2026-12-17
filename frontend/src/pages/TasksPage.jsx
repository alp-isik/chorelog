// The home page in a household: this week's points, the chores to log
// (with your usual ones on top), and what the household logged in the last
// 7 days (closed until opened).

import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router'
import { apiRequest } from '../api'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import PageArt from '../art/PageArt'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import PointsBar from '../points/PointsBar'
import { USUAL_COUNT, USUAL_DAYS, usualChores } from '../profile/stats'
import ChoreList from '../tasks/ChoreList'
import LoggedToast from '../tasks/LoggedToast'
import RecentLogs from '../tasks/RecentLogs'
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
  const heading = usePageTitle('Chores')
  const tasks = useFetch('/tasks')
  const logs = useFetch('/completions?days=7')
  const points = useFetch('/group/points?period=week')
  // Loaded once: a log does not change "Your usual" until the next visit,
  // so no row moves under your finger.
  const monthLogs = useFetch(`/completions?days=${USUAL_DAYS}`)
  // The message after a log: { completion, undone, undoing, error }.
  // LoggedToast closes it after 8 seconds, unless it is kept open.
  const [message, setMessage] = useState(null)
  const [logsOpen, setLogsOpen] = useState(false)
  const logsToggle = useRef(null)
  const logsId = useId()

  // A log or an undo changes both the list and the points.
  function reloadLogs() {
    logs.reload()
    points.reload()
  }

  // Opens the logs first (flushSync), so the scroll can put the heading at
  // the top with the logs under it.
  function showLogs() {
    flushSync(() => setLogsOpen(true))
    logsToggle.current.scrollIntoView({ block: 'start' })
    logsToggle.current.focus({ preventScroll: true })
  }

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
    reloadLogs()
  }

  // Returns true when the log was undone.
  async function undoFromMessage() {
    const { id } = message.completion
    updateMessage(id, { undoing: true, error: null })
    try {
      await apiRequest(`/completions/${id}`, { method: 'DELETE' })
      updateMessage(id, { undone: true, undoing: false })
      reloadLogs()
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

  // A log undone or removed in "Last 7 days". Its row goes away, so the
  // focus moves to the "Last 7 days" button.
  function handleListUndone(log) {
    updateMessage(log.id, { undone: true, error: null })
    reloadLogs()
    logsToggle.current.focus({ preventScroll: true })
  }

  let emptyMessage = 'No chores yet. Ask an admin to add some.'
  if (isAdmin(user)) {
    emptyMessage = (
      <>
        No chores yet.
        <Link to="/admin/chores/new" className="button-outline mt-3 block w-fit text-base text-ink">
          Add the first one
        </Link>
      </>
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
    return (
      <ChoreList
        tasks={tasks.data.tasks}
        usualTasks={findUsualTasks(monthLogs, tasks.data.tasks, user.id)}
        emptyMessage={emptyMessage}
        onLogged={handleLogged}
      />
    )
  }

  function logsContent() {
    if (logs.error) {
      return <LoadFailed error={logs.error} onRetry={logs.reload} />
    }
    if (logs.loading) {
      return <p className="mt-4 text-muted">Loading…</p>
    }
    return <RecentLogs logs={logs.data.completions} user={user} onUndone={handleListUndone} />
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader>
        <div className="min-w-0 flex-1">
          {/* The cat stretches by day and sleeps at night. */}
          <PageArt name="cat-stretch-day" className="day-only mx-auto" lazy />
          <PageArt name="cat-sleep-night" className="night-only mx-auto" lazy />
        </div>
      </AppHeader>
      <p className="mt-1 font-marker text-lg font-bold break-words">{user.group.name}</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 ref={heading} tabIndex={-1} className="font-marker text-4xl font-bold">
          Chores
        </h1>
        <button
          type="button"
          onClick={showLogs}
          aria-label="Show the last 7 days"
          className="button-outline shrink-0"
        >
          Last 7 days
        </button>
      </div>
      {pointsContent()}
      {choresContent()}

      <h2 className="mt-12 font-marker text-2xl font-bold">
        <button
          ref={logsToggle}
          type="button"
          onClick={() => setLogsOpen((open) => !open)}
          aria-expanded={logsOpen}
          aria-controls={logsId}
          className="flex w-full scroll-mt-6 items-center justify-between gap-3 rounded-lg text-left focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-marker"
        >
          Last 7 days
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className={`size-7 fill-none stroke-current stroke-[2.5] [stroke-linecap:round] [stroke-linejoin:round] transition-transform motion-reduce:transition-none ${logsOpen ? 'rotate-180' : ''}`}
          >
            <path d="M6 9 L12 15 L18 9" />
          </svg>
        </button>
      </h2>
      <div id={logsId} hidden={!logsOpen}>
        {logsContent()}
      </div>

      <LoggedToast
        message={message}
        onUndo={undoFromMessage}
        onClose={closeMessage}
        onTimeUp={() => setMessage(null)}
      />
    </main>
  )
}
