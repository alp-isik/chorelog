// Admin: archived chores. Anyone who manages can bring one back. Only the
// owner can delete one for good, with its whole history, after typing its
// name.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import { pointsLabel } from '../tasks/points'

export default function ArchivedChores({ tasks, isOwner, onChanged }) {
  const [error, setError] = useState(null)
  const heading = useRef(null)

  // Runs one API call, then loads the lists again. Returns true on success.
  async function save(request) {
    setError(null)
    try {
      await request()
      onChanged()
      return true
    } catch (saveError) {
      setError(saveError.message)
      return false
    }
  }

  // A change can build the row again or take it away, with the button that
  // had the focus: after a change that worked, the focus moves to the heading.
  async function saveRow(request) {
    if (await save(request)) {
      heading.current.focus()
    }
  }

  return (
    <section className="mt-12">
      <h2 ref={heading} tabIndex={-1} className="font-marker text-2xl font-bold">
        Archived chores
      </h2>
      {tasks.length === 0 && <p className="mt-2 text-muted">No archived chores.</p>}
      <ErrorMessage text={error} className="mt-3" />
      <ul className="mt-2 divide-y-2 divide-ink/15">
        {tasks.map((task) => (
          <ArchivedRow
            key={task.id}
            task={task}
            isOwner={isOwner}
            onBringBack={() =>
              saveRow(() => apiRequest(`/tasks/${task.id}/reactivate`, { method: 'PATCH' }))
            }
            onDelete={() =>
              saveRow(() =>
                apiRequest(`/tasks/${task.id}`, {
                  method: 'DELETE',
                  body: { confirmName: task.name },
                }),
              )
            }
          />
        ))}
      </ul>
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
          <span className="block font-marker font-bold break-words">{task.name}</span>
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
            className="button-outline"
          >
            Delete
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
