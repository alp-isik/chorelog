// Admin: the "Manage" page. The active chores with an "Edit" link each,
// the categories, and the archived chores. After an archive on the edit
// page, it says which chore was archived.

import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import ArchivedChores from '../admin/ArchivedChores'
import CategoryManager from '../admin/CategoryManager'
import { useAuth } from '../auth/useAuth'
import AppHeader from '../components/AppHeader'
import LoadFailed from '../components/LoadFailed'
import StatusMessage from '../components/StatusMessage'
import { CategoryArt } from '../tasks/ChoreArt'
import { groupByCategory } from '../tasks/groupByCategory'
import { pointsLabel } from '../tasks/points'
import { useFetch } from '../useFetch'
import { usePageTitle } from '../usePageTitle'

export default function AdminPage() {
  const { user } = useAuth()
  const tasks = useFetch('/tasks')
  const archived = useFetch('/tasks/archived')
  const categories = useFetch('/categories')
  const location = useLocation()
  const [archivedName, setArchivedName] = useState(location.state?.archived ?? null)

  // A change in one list can change the others: a deleted category moves
  // its chores to "Other", and a chore brought back leaves the archive.
  // The archive message is old news after a change here.
  function reloadAll() {
    setArchivedName(null)
    tasks.reload()
    archived.reload()
    categories.reload()
  }

  const loadError = tasks.error ?? archived.error ?? categories.error
  if (loadError) {
    return (
      <AdminFrame>
        <LoadFailed error={loadError} onRetry={reloadAll} />
      </AdminFrame>
    )
  }
  if (tasks.loading || archived.loading || categories.loading) {
    return (
      <AdminFrame>
        <p className="mt-6 text-muted">Loading…</p>
      </AdminFrame>
    )
  }

  const groups = groupByCategory(tasks.data.tasks)

  // The status line is on the page, empty, while the lists load, so a
  // screen reader reads the message when it comes.
  return (
    <AdminFrame message={archivedName && `Archived ${archivedName}. You can bring it back below.`}>
      <Link to="/admin/chores/new" className="button-primary mt-6 block text-center">
        Add a chore
      </Link>

      <section className="mt-10">
        <h2 className="font-marker text-2xl font-bold">Chores</h2>
        {groups.length === 0 && <p className="mt-2 text-muted">No chores yet.</p>}
        {groups.map((group) => (
          <div key={group.id} className="mt-4">
            <h3 className="font-marker text-xl font-bold break-words">{group.name}</h3>
            <ul className="mt-1 divide-y-2 divide-ink/15">
              {group.tasks.map((task) => (
                <li key={task.id} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block font-marker font-bold break-words">{task.name}</span>
                    <span className="block text-muted">{pointsLabel(task)}</span>
                  </span>
                  <Link
                    to={`/admin/chores/${task.id}`}
                    aria-label={`Edit ${task.name}`}
                    className="button-outline"
                  >
                    Edit
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <CategoryManager categories={categories.data.categories} onChanged={reloadAll} />
      <ArchivedChores
        tasks={archived.data.tasks}
        isOwner={user.role === 'owner'}
        onChanged={reloadAll}
      />
    </AdminFrame>
  )
}

function AdminFrame({ message = null, children }) {
  const heading = usePageTitle('Manage')

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-3 pb-32">
      <AppHeader>
        {/* The bucket and brush of the Cleaning chores: the tools to keep the list. */}
        <div className="min-w-0 flex-1">
          <CategoryArt name="cleaning" />
        </div>
      </AppHeader>
      <h1 ref={heading} tabIndex={-1} className="mt-1 font-marker text-4xl font-bold">
        Manage
      </h1>
      <StatusMessage text={message} className="mt-4" />
      {children}
    </main>
  )
}
