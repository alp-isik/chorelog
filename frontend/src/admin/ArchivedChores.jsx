// Admin, in edit mode on Chores: the archived chores, under the
// "Archived" chip. It loads them when it shows, so a member never asks for
// them. Anyone who manages can bring one back. Only the owner can delete
// one for good, with its whole history, after typing its name.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import LoadFailed from '../components/LoadFailed'
import { TrashIcon } from '../components/icons'
import { matchesSearch } from '../tasks/search'
import { pointsLabel } from '../tasks/points'
import { useFetch } from '../useFetch'

// onChanged(message) runs after a change, with what happened.
export default function ArchivedChores({ search, isOwner, onChanged }) {
  const archived = useFetch('/tasks/archived')
  const [error, setError] = useState(null)
  const heading = useRef(null)

  // Runs one API call, then loads the lists again. A change can take the
  // row away, with the button that had the focus: after a change that
  // worked, the focus moves to the heading.
  async function saveRow(request, message) {
    setError(null)
    try {
      await request()
    } catch (saveError) {
      setError(saveError.message)
      return
    }
    archived.reload()
    onChanged(message)
    heading.current.focus()
  }

  function content() {
    if (archived.error) {
      return <LoadFailed error={archived.error} onRetry={archived.reload} />
    }
    if (archived.loading) {
      return <p className="mt-2 text-muted">Loading…</p>
    }
    const tasks = archived.data.tasks.filter((task) => matchesSearch(task, search))
    if (tasks.length === 0) {
      return <p className="mt-2 text-muted">No archived chores.</p>
    }
    return (
      <ul className="mt-2 divide-y-2 divide-ink/15">
        {tasks.map((task) => (
          <ArchivedRow
            key={task.id}
            task={task}
            isOwner={isOwner}
            onBringBack={() =>
              saveRow(
                () => apiRequest(`/tasks/${task.id}/reactivate`, { method: 'PATCH' }),
                `Brought back ${task.name}.`,
              )
            }
            onDelete={() =>
              saveRow(
                () =>
                  apiRequest(`/tasks/${task.id}`, {
                    method: 'DELETE',
                    body: { confirmName: task.name },
                  }),
                `Deleted ${task.name} for good.`,
              )
            }
          />
        ))}
      </ul>
    )
  }

  return (
    <section className="mt-4">
      <h2 ref={heading} tabIndex={-1} className="font-marker text-xl font-bold">
        Archived chores
      </h2>
      <ErrorMessage text={error} className="mt-3" />
      {content()}
    </section>
  )
}

function ArchivedRow({ task, isOwner, onBringBack, onDelete }) {
  const [confirming, setConfirming] = useState(false)
  const [typedName, setTypedName] = useState('')
  const [deleting, setDeleting] = useState(false)
  const deleteButton = useRef(null)
  // A phone keyboard may add a space at the end; the case must match.
  const nameMatches = typedName.trim() === task.name

  async function handleDelete() {
    if (deleting) {
      return
    }
    setDeleting(true)
    await onDelete()
    setDeleting(false)
  }

  // The confirm part goes away: the focus goes back to the button that opened it.
  // While the delete runs, Cancel ignores taps.
  function cancelDelete() {
    if (deleting) {
      return
    }
    flushSync(() => {
      setConfirming(false)
      setTypedName('')
    })
    deleteButton.current.focus()
  }

  return (
    <li className="py-3">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1">
          <span className="block font-marker text-lg font-bold break-words">{task.name}</span>
          <span className="block text-muted">{pointsLabel(task)}</span>
        </span>
        <button
          type="button"
          onClick={onBringBack}
          aria-label={`Bring back ${task.name}`}
          className="button-outline"
        >
          Bring back
        </button>
        {isOwner && !confirming && (
          <button
            ref={deleteButton}
            type="button"
            onClick={() => setConfirming(true)}
            aria-label={`Delete ${task.name} for good`}
            title="Delete for good"
            className="button-icon border-danger text-danger"
          >
            <TrashIcon />
          </button>
        )}
      </div>

      {confirming && (
        <div className="mt-3 rounded-lg border-2 border-danger p-3">
          <label htmlFor={`delete-${task.id}`} className="block break-words">
            This deletes <span className="font-bold">{task.name}</span> and all its logs for good.
            Type its name to confirm.
          </label>
          <input
            id={`delete-${task.id}`}
            // The Delete button that opened this goes away.
            autoFocus
            autoCapitalize="off"
            autoComplete="off"
            spellCheck={false}
            value={typedName}
            onChange={(event) => setTypedName(event.target.value)}
            className="field-input mt-2"
          />
          <div className="mt-3 flex gap-2">
            {/* disabled until the name matches: the focus is in the field then. */}
            <button
              type="button"
              onClick={handleDelete}
              disabled={!nameMatches}
              aria-disabled={deleting}
              className="button-danger"
            >
              {deleting ? 'Deleting…' : 'Delete for good'}
            </button>
            <button
              type="button"
              onClick={cancelDelete}
              aria-disabled={deleting}
              className="button-outline"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
