// One floor in a card. Closed, it names its rooms. Open, it has the rooms to pick, and under them
// "Rename floor" and "Remove floor", which ask in the same place.

import { useEffect, useId, useRef } from 'react'
import { flushSync } from 'react-dom'
import { MAX_NAME } from '../api/limits'
import { useActionError } from '../api/useActionError'
import CancelButton from '../components/CancelButton'
import ConfirmStep from '../components/ConfirmStep'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { FoldIcon, PencilIcon, TrashIcon } from '../components/icons'
import { useOpenPart } from '../components/useOpenPart'
import RoomButtons from './RoomButtons'
import { floorNameProblem, pickedRooms, renameFloor } from './roomPlan'

// floors: all of them, for the names. isNew: a tap just added this floor.
export default function FloorCard({ floor, floors, isNew, onChange, onRemove }) {
  const contentId = useId()
  const card = useRef(null)
  const rename = useOpenPart(() => onChange({ ...floor, typedName: null }))
  const isRenaming = floor.typedName !== null
  const remove = useOpenPart(() => {})
  const names = pickedRooms(floor).map((room) => room.name)

  // All of a new floor, not only the button with the focus.
  useEffect(() => {
    if (isNew) {
      card.current.scrollIntoView({ block: 'nearest' })
    }
  }, [isNew])

  function handleRename() {
    flushSync(() => onChange(renameFloor(floor)))
    rename.openButton.current?.focus()
  }

  // A floor with no rooms loses nothing.
  function handleRemove() {
    if (names.length === 0) {
      onRemove()
    } else {
      remove.open()
    }
  }

  return (
    <section ref={card} aria-label={floor.name} className="card py-[8px]">
      <h2>
        <button
          type="button"
          autoFocus={isNew}
          onClick={() => onChange({ ...floor, isOpen: !floor.isOpen })}
          aria-expanded={floor.isOpen}
          aria-controls={floor.isOpen ? contentId : undefined}
          className="button-row"
        >
          {/* The size of the name has a limit, so "Downstairs" fits a small phone with large text. */}
          <span className="min-w-0">
            <span className="block font-marker text-[min(1.25rem,6.5vw)]/[1.4]">{floor.name}</span>
            <span className="block font-normal text-muted">
              {floor.isOpen ? 'Tap the rooms on this floor' : names.join(', ') || 'No rooms yet'}
            </span>
          </span>
          <span className="shrink-0">
            <FoldIcon open={floor.isOpen} />
          </span>
        </button>
      </h2>
      {floor.isOpen && (
        <div id={contentId} className="pb-[4px]">
          <RoomButtons
            floor={floor}
            legend={`Rooms of ${floor.name}`}
            onChange={onChange}
            className="mt-1"
          />
          {isRenaming && (
            <RenameForm
              floor={floor}
              floors={floors}
              onChange={onChange}
              onRename={handleRename}
              onCancel={rename.close}
            />
          )}
          {remove.isOpen && (
            <ConfirmStep
              danger
              confirmLabel="Remove floor"
              onConfirm={onRemove}
              onCancel={remove.close}
            >
              Remove {floor.name} and its {names.length === 1 ? 'room' : `${names.length} rooms`}?
            </ConfirmStep>
          )}
          {!isRenaming && !remove.isOpen && (
            <div className="mt-2 flex flex-wrap gap-x-6">
              <button
                ref={rename.openButton}
                type="button"
                onClick={() => onChange({ ...floor, typedName: floor.name })}
                aria-label={`Rename floor ${floor.name}`}
                className="button-text"
              >
                <PencilIcon />
                Rename floor
              </button>
              <button
                ref={remove.openButton}
                type="button"
                onClick={handleRemove}
                aria-label={`Remove floor ${floor.name}`}
                className="button-text"
              >
                <TrashIcon />
                Remove floor
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

// The name stands on the floor, so "Save rooms" has it too.
function RenameForm({ floor, floors, onChange, onRename, onCancel }) {
  const [error, setError] = useActionError()

  function check() {
    const text = floorNameProblem(floor, floors)
    return text && { field: 'name', text }
  }

  return (
    <Form check={check} error={error} setError={setError} onSubmit={onRename} className="mt-3">
      <FormField
        label="Name of the floor"
        autoFocus
        field="name"
        error={error}
        maxLength={MAX_NAME}
        autoComplete="off"
        enterKeyHint="done"
        value={floor.typedName}
        onChange={(event) => onChange({ ...floor, typedName: event.target.value })}
      />
      <div className="mt-3 mb-1 flex flex-wrap gap-2">
        <button type="submit" className="button-outline">
          Rename
        </button>
        <CancelButton onCancel={onCancel} />
      </div>
    </Form>
  )
}
