// Admin, in edit mode on Chores: the archived chores, for
// "Archived" in the row of choices. It loads them when it shows, so a member never asks for
// them. Anyone who manages can bring one back. Only the owner can delete
// one for good, with its whole history, after typing its name.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api/request'
import { useFetch } from '../api/useFetch'
import { useSave } from '../api/useSave'
import { pointsLabel } from '../chores/chorePoints'
import { matchesSearch } from '../chores/search'
import { TrashIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'
import LoadFailed from '../messages/LoadFailed'

// save(request, message) runs one API call, then loads the chores again and
// says what happened. It throws when the call failed: the row shows the error.
export default function ArchivedChores({ search, isOwner, save }) {
  const archived = useFetch('/tasks/archived')
  const heading = useRef(null)

  // A change can take the row away, with the button that had the focus:
  // after a change that worked, the focus moves to the heading.
  async function saveRow(request, message) {
    await save(request, message)
    archived.reload()
    heading.current?.focus()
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
      {content()}
    </section>
  )
}

function ArchivedRow({ task, isOwner, onBringBack, onDelete }) {
  const [confirming, setConfirming] = useState(false)
  const [typedName, setTypedName] = useState('')
  const { error, setError, saving, save } = useSave()
  const deleteButton = useRef(null)
  // A phone keyboard may add a space at the end; the case must match.
  const nameMatches = typedName.trim() === task.name

  // The confirm part goes away: the focus goes back to the button that opened it.
  // While the delete runs, Cancel ignores taps.
  function cancelDelete() {
    if (saving) {
      return
    }
    flushSync(() => {
      setConfirming(false)
      setTypedName('')
      setError(null)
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
          onClick={() => save(onBringBack, `Could not bring back ${task.name}.`)}
          aria-disabled={saving}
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
              onClick={() => save(onDelete, `Could not delete ${task.name}.`)}
              disabled={!nameMatches}
              aria-disabled={saving}
              className="button-danger"
            >
              {saving ? 'Deleting…' : 'Delete for good'}
            </button>
            <button
              type="button"
              onClick={cancelDelete}
              aria-disabled={saving}
              className="button-outline"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      <div className="relative">
        <ErrorMessage text={error?.text} className="mt-2" />
      </div>
    </li>
  )
}
