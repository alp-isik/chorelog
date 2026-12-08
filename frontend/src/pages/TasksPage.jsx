// The home page in a household: this week's points, the chores to log,
// and what the household logged in the last 7 days.

import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import PointsBar from '../points/PointsBar'
import ChoreList from '../tasks/ChoreList'
import LoggedToast from '../tasks/LoggedToast'
import RecentLogs from '../tasks/RecentLogs'
import { useFetch } from '../useFetch'

const TOAST_MS = 6000

export default function TasksPage() {
  const { user } = useAuth()
  const tasks = useFetch('/tasks')
  const logs = useFetch('/completions?days=7')
  const points = useFetch('/group/points?period=week')
  const [lastLog, setLastLog] = useState(null)
  const toastTimer = useRef(null)

  // A log or an undo changes both the list and the points.
  function reloadLogs() {
    logs.reload()
    points.reload()
  }

  function handleLogged(completion) {
    setLastLog(completion)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setLastLog(null), TOAST_MS)
    reloadLogs()
  }

  function handleToastUndone() {
    clearTimeout(toastTimer.current)
    setLastLog(null)
    reloadLogs()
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
    if (tasks.loading) {
      return <p className="mt-4 text-muted">Loading chores...</p>
    }
    return (
      <ChoreList tasks={tasks.data.tasks} emptyMessage={emptyMessage} onLogged={handleLogged} />
    )
  }

  function logsContent() {
    if (logs.error) {
      return <LoadFailed error={logs.error} onRetry={logs.reload} />
    }
    if (logs.loading) {
      return <p className="mt-4 text-muted">Loading...</p>
    }
    return <RecentLogs logs={logs.data.completions} user={user} onUndone={reloadLogs} />
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-6 pb-32">
      <AppHeader />
      <p className="mt-8 text-muted">{user.group.name}</p>
      <h1 className="font-marker text-4xl font-bold">Chores</h1>
      {pointsContent()}
      {choresContent()}

      <h2 className="mt-12 font-marker text-2xl font-bold">Last 7 days</h2>
      {logsContent()}

      {lastLog && (
        <LoggedToast key={lastLog.id} completion={lastLog} onUndone={handleToastUndone} />
      )}
    </main>
  )
}
