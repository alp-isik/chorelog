// Admin: archived chores. Anyone who manages can bring one back. Only the
// owner can delete one for good, with its whole history, after typing its
// name.

import { useState } from 'react'
import { apiRequest } from '../api'
import { pointsLabel } from '../tasks/points'

export default function ArchivedChores({ tasks, isOwner, onChanged }) {
  const [error, setError] = useState(null)

  async function save(request) {
    setError(null)
    try {
      await request()
      onChanged()
    } catch (saveError) {
      setError(saveError.message)
    }
  }

  return (
    <section className="mt-12">
      <h2 className="font-marker text-2xl font-bold">Archived chores</h2>
      {tasks.length === 0 && <p className="mt-2 text-muted">No archived chores.</p>}
      {error && (
        <p role="alert" className="mt-3 font-bold text-danger">
          {error}
        </p>
      )}
      <ul className="mt-2 divide-y-2 divide-ink/15">
        {tasks.map((task) => (
          <ArchivedRow
            key={task.id}
            task={task}
            isOwner={isOwner}
            onBringBack={() =>
              save(() => apiRequest(`/tasks/${task.id}/reactivate`, { method: 'PATCH' }))
            }
            onDelete={() =>
              save(() =>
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
  const [deleting, setDeleting] = useState(false)
  const [typedName, setTypedName] = useState('')
  // A phone keyboard may add a space at the end; the case must match.
  const nameMatches = typedName.trim() === task.name

  return (
    <li className="py-3">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1">
          <span className="block font-marker font-bold">{task.name}</span>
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
        {isOwner && !deleting && (
          <button
            type="button"
            onClick={() => setDeleting(true)}
            aria-label={`Delete ${task.name} for good`}
            className="button-outline"
          >
            Delete
          </button>
        )}
      </div>

      {deleting && (
        <div className="mt-3 rounded-lg border-2 border-danger p-3">
          <label htmlFor={`delete-${task.id}`} className="block">
            This deletes <span className="font-bold">{task.name}</span> and all its logs for good.
            Type its name to confirm.
          </label>
          <input
            id={`delete-${task.id}`}
            autoCapitalize="off"
            autoComplete="off"
            spellCheck={false}
            value={typedName}
            onChange={(event) => setTypedName(event.target.value)}
            className="field-input mt-2"
          />
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={onDelete}
              disabled={!nameMatches}
              className="button-outline border-danger text-danger"
            >
              Delete for good
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleting(false)
                setTypedName('')
              }}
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
