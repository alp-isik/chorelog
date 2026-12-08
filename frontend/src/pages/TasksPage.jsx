// The home page in a household: the chores to log, and what the
// household logged in the last 7 days.

import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { isAdmin } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import ChoreList from '../tasks/ChoreList'
import LoggedToast from '../tasks/LoggedToast'
import RecentLogs from '../tasks/RecentLogs'
import { useFetch } from '../useFetch'

const TOAST_MS = 6000

export default function TasksPage() {
  const { user } = useAuth()
  const tasks = useFetch('/tasks')
  const logs = useFetch('/completions?days=7')
  const [lastLog, setLastLog] = useState(null)
  const toastTimer = useRef(null)

  function handleLogged(completion) {
    setLastLog(completion)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setLastLog(null), TOAST_MS)
    logs.reload()
  }

  function handleToastUndone() {
    clearTimeout(toastTimer.current)
    setLastLog(null)
    logs.reload()
  }

  let emptyMessage = 'No chores yet. Ask an admin to add some.'
  if (isAdmin(user)) {
    emptyMessage = (
      <>
        No chores yet.{' '}
        <Link to="/admin/chores/new" className="text-link">
          Add the first one
        </Link>
      </>
    )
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
    return <RecentLogs logs={logs.data.completions} user={user} onUndone={logs.reload} />
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-6 pb-28">
      <AppHeader />
      <p className="mt-8 text-muted">{user.group.name}</p>
      <h1 className="font-marker text-4xl font-bold">Chores</h1>
      {choresContent()}

      <h2 className="mt-12 font-marker text-2xl font-bold">Last 7 days</h2>
      {logsContent()}

      {lastLog && (
        <LoggedToast key={lastLog.id} completion={lastLog} onUndone={handleToastUndone} />
      )}
    </main>
  )
}

function LoadFailed({ error, onRetry }) {
  return (
    <div className="mt-4">
      <p role="alert" className="font-bold text-danger">
        {error.message}
      </p>
      <button type="button" onClick={onRetry} className="button-outline mt-3">
        Try again
      </button>
    </div>
  )
}
