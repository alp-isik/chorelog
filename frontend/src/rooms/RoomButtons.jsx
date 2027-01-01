// The rooms of one floor to pick, and at the end the ways to add one: another bathroom, or a name of
// your own. One that you added goes away with a tap too, like every other.

import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { MAX_NAME } from '../api/limits'
import { useActionError } from '../api/useActionError'
import Form from '../components/Form'
import FormField from '../components/FormField'
import ErrorMessage from '../messages/ErrorMessage'
import StatusMessage from '../messages/StatusMessage'
import { ROOM_KINDS } from './roomKinds'
import {
  addAnother,
  addOwnRoom,
  findRoom,
  listOf,
  notInWholeHome,
  pickedRooms,
  toggleRoom,
} from './roomPlan'

// legend: whose rooms they are, for a screen reader. onChange gets the changed floor.
export default function RoomButtons({ floor, legend, onChange, className = '' }) {
  const [error, setError] = useActionError()
  // The name of the room that was added last, for a screen reader.
  const [added, setAdded] = useState(null)
  const field = useRef(null)
  const errorId = useId()
  const { typed } = floor
  const picked = pickedRooms(floor)
  const leftOut = notInWholeHome(floor).map(({ name }) => name)
  const repeatable = ROOM_KINDS.filter(
    ({ kind, canRepeat }) => canRepeat && picked.some((room) => room.kind === kind),
  )

  function toggleField() {
    setError(null)
    flushSync(() => onChange({ ...floor, typed: typed === null ? '' : null }))
    field.current?.focus()
  }

  function check() {
    if (!typed.trim()) {
      return { field: 'name', text: 'Type the name of the room.' }
    }
    if (findRoom(floor, typed)?.isPicked) {
      return { field: 'name', text: `${typed.trim()} is there already.` }
    }
    return null
  }

  function showAdded(newFloor) {
    const isNew = (room) => !findRoom(floor, room.name)?.isPicked
    setAdded(pickedRooms(newFloor).find(isNew).name)
    onChange(newFloor)
  }

  // The field stays open for the next one.
  function handleAdd() {
    showAdded({ ...addOwnRoom(floor, typed), typed: '' })
    field.current.focus()
  }

  return (
    <div className={className}>
      <fieldset className="min-w-0">
        <legend className="sr-only">{legend}</legend>
        <div className="flex flex-wrap gap-2">
          {floor.rooms.map(({ name, isPicked }) => (
            <label key={name} className="choice max-w-full break-words not-has-checked:bg-paper">
              <input
                type="checkbox"
                className="sr-only"
                checked={isPicked}
                onChange={() => onChange(toggleRoom(floor, name))}
              />
              {name}
            </label>
          ))}
          {repeatable.map((room) => (
            <button
              key={room.kind}
              type="button"
              onClick={() => showAdded(addAnother(floor, room))}
              className="room-new"
            >
              Another {room.name.toLowerCase()}
            </button>
          ))}
          <button
            type="button"
            onClick={toggleField}
            aria-expanded={typed !== null}
            className="room-new"
          >
            Your own
          </button>
        </div>
      </fieldset>
      <StatusMessage text={added && `Added ${added}.`} className="sr-only" />
      {leftOut.length > 0 && (
        <p className="mt-3 break-words text-muted">
          When you log Vacuum for the whole home, {listOf(leftOut)}{' '}
          {leftOut.length === 1 ? 'does' : 'do'} not count.
        </p>
      )}
      {typed !== null && (
        <Form check={check} error={error} setError={setError} onSubmit={handleAdd} className="mt-3">
          {/* With large text, "Add" goes under the field, which keeps its room. */}
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1 basis-40">
              <FormField
                ref={field}
                label="Name of the room"
                errorId={error ? errorId : undefined}
                maxLength={MAX_NAME}
                autoComplete="off"
                enterKeyHint="done"
                value={typed}
                onChange={(event) => onChange({ ...floor, typed: event.target.value })}
              />
            </div>
            <button type="submit" className="button-outline h-12 px-5">
              Add
            </button>
          </div>
          <ErrorMessage id={errorId} text={error?.text} className="mt-1" />
        </Form>
      )}
    </div>
  )
}
