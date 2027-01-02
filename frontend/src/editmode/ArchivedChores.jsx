// Admin, in edit mode on Chores: the archived chores, for "Archived" in the row of choices.
// It loads them when it shows, so a member never asks for them. An admin or the owner can
// bring one back. Only the owner can delete one for good, with its whole history, after
// typing its name.

import { useEffect, useRef, useState } from 'react'
import { apiRequest } from '../api/request'
import { useFetch } from '../api/useFetch'
import { useSave } from '../api/useSave'
import { searchItems, textOfChore } from '../chores/search'
import CancelButton from '../components/CancelButton'
import { TrashIcon } from '../components/icons'
import { useOpenPart } from '../components/useOpenPart'
import ErrorMessage from '../messages/ErrorMessage'
import LoadFailed from '../messages/LoadFailed'
import { useShowsPoints } from '../points/pointsShown'
import { nameWithPlace } from '../rooms/choreGroups'
import { tapPointsLabel } from '../rooms/roomsOfChore'
import { useHome } from '../rooms/useHome'

// save(request, message) runs one API call, then loads the chores again and
// says what happened. It throws when the call failed: the row shows the error.
export default function ArchivedChores({ search, isOwner, save }) {
  const archived = useFetch('/chores/archived')
  const heading = useRef(null)

  // A change can take the row away, with the button that had the focus:
  // after a change that worked, the focus moves to the heading.
  async function saveRow(request, message) {
    try {
      await save(request, message)
    } finally {
      // Also after a refusal: the chore can have another name or be back in the list by now.
      archived.reload()
    }
    heading.current?.focus()
  }

  function bringBack(chore) {
    return saveRow(
      () => apiRequest(`/chores/${chore.id}/reactivate`, { method: 'PATCH' }),
      `Brought back ${chore.name}.`,
    )
  }

  function deleteForGood(chore) {
    const body = { confirmName: chore.name }
    return saveRow(
      () => apiRequest(`/chores/${chore.id}`, { method: 'DELETE', body }),
      `Deleted ${chore.name} for good.`,
    )
  }

  function content() {
    if (archived.error) {
      return <LoadFailed error={archived.error} onRetry={archived.reload} />
    }
    if (archived.loading) {
      return <p className="mt-2 text-muted">Loading…</p>
    }
    const { found: chores } = searchItems(archived.data.chores, textOfChore, search)
    if (chores.length === 0) {
      const isSearch = search.trim() !== ''
      return (
        <p className="my-2 text-muted">{isSearch ? 'No chores match.' : 'No archived chores.'}</p>
      )
    }
    return (
      <ul className="mt-2 divide-y-2 divide-ink/15">
        {chores.map((chore) => (
          <ArchivedRow
            key={chore.id}
            chore={chore}
            isOwner={isOwner}
            onBringBack={() => bringBack(chore)}
            onDelete={() => deleteForGood(chore)}
          />
        ))}
      </ul>
    )
  }

  return (
    // On a wide window a card, as every other list here (layout/room-cards.css).
    <div className="room-cards mt-4 wide:mt-0">
      <section className="room-card room-card-alone">
        <div className="card-head">
          <h2
            ref={heading}
            tabIndex={-1}
            className="card-title wide:flex wide:min-h-12 wide:items-center"
          >
            Archived chores
          </h2>
        </div>
        {content()}
      </section>
    </div>
  )
}

function ArchivedRow({ chore, isOwner, onBringBack, onDelete }) {
  const home = useHome()
  const name = nameWithPlace(chore, home)
  const showPoints = useShowsPoints()
  const { error, setError, saving, save } = useSave()
  const { isOpen, open, close, openButton } = useOpenPart(() => setError(null))

  return (
    <li className="py-3">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1">
          <span className="block font-marker text-lg font-bold break-words">{name}</span>
          {showPoints && <span className="block text-muted">{tapPointsLabel(chore, home)}</span>}
        </span>
        <button
          type="button"
          onClick={() => save(onBringBack, `Could not bring back ${chore.name}.`)}
          aria-disabled={saving}
          aria-label={`Bring back ${name}`}
          className="button-outline"
        >
          Bring back
        </button>
        {isOwner && !isOpen && (
          <button
            ref={openButton}
            type="button"
            onClick={open}
            aria-label={`Delete ${name} for good`}
            title="Delete for good"
            className="button-icon border-danger text-danger"
          >
            <TrashIcon />
          </button>
        )}
      </div>

      {isOpen && (
        <ConfirmDelete
          chore={chore}
          saving={saving}
          onDelete={() => save(onDelete, `Could not delete ${chore.name}.`)}
          onCancel={close}
        />
      )}
      <div className="relative">
        <ErrorMessage text={error?.text} className="mt-2" />
      </div>
    </li>
  )
}

// The button works when the name of the chore is typed. saving: the delete or a "Bring back"
// runs. onDelete returns the promise of the delete.
function ConfirmDelete({ chore, saving, onDelete, onCancel }) {
  const [typedName, setTypedName] = useState('')
  const [deleting, setDeleting] = useState(false)
  const field = useRef(null)
  // A phone keyboard may add a space at the end; the case must match.
  const nameMatches = typedName.trim() === chore.name

  // The Delete button that opened this goes away. And with a new name from the API, the typed one is
  // wrong, so the button below turns off.
  useEffect(() => field.current.focus(), [chore.name])

  async function handleDelete() {
    if (saving) {
      return
    }
    setDeleting(true)
    await onDelete()
    setDeleting(false)
  }

  return (
    <div className="mt-3 rounded-lg border-2 border-danger p-3">
      <label htmlFor={`delete-${chore.id}`} className="block break-words">
        This deletes <span className="font-bold">{chore.name}</span> and all its logs for good. Type
        its name to confirm.
      </label>
      <input
        id={`delete-${chore.id}`}
        ref={field}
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
          aria-disabled={saving}
          className="button-danger"
        >
          {deleting ? 'Deleting…' : 'Delete for good'}
        </button>
        <CancelButton onCancel={onCancel} saving={saving} />
      </div>
    </div>
  )
}
