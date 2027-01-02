// Admin: a small sheet over the log sheet, for one name on the list of a chore. It changes the
// name, its kind and its points, or removes it. Remove asks first. The API then archives a name
// that was logged (its logs keep their points) and deletes one that never was.

import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { changedFields } from '../api/changedFields'
import { MAX_OPTION_LABEL } from '../api/limits'
import { apiRequest } from '../api/request'
import { useSave } from '../api/useSave'
import { ofOneRoom } from '../chores/chorePoints'
import { nameTotalText } from '../chores/choreTotal'
import { checkLabelIsFree, checkOption } from '../chores/optionNames'
import ConfirmStep from '../components/ConfirmStep'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { TrashIcon } from '../components/icons'
import Sheet from '../components/Sheet'
import ErrorMessage from '../messages/ErrorMessage'
import { useShowsPoints } from '../points/pointsShown'
import { roomsInOneTap } from '../rooms/roomsOfChore'
import { useHome } from '../rooms/useHome'
import { OTHER_KIND } from './nameOrder'

// The fields as the API takes them. No points: the name follows its kind or the chore.
function fieldsOf(label, parentId, points) {
  return { label: label.trim(), parentId, points: points === '' ? null : Number(points) }
}

// onDone(text): it is saved or removed, with the words for the message. onListChanged
// loads the chores again after an error: the change may be saved.
export default function NameSheet({ chore, option, onDone, onListChanged, onClose }) {
  const home = useHome()
  const showPoints = useShowsPoints()
  // In rooms, a name with no points of its own gives those of one room.
  const shownChore = roomsInOneTap(chore, home) > 0 ? ofOneRoom(chore) : chore
  // On a fixed list, each name has its own points.
  const canFollow = shownChore.membersAddOptions
  const startPoints = canFollow && option.followsPoints ? '' : String(option.points)
  const [label, setLabel] = useState(option.label)
  const [parentId, setParentId] = useState(option.parentId)
  const [points, setPoints] = useState(startPoints)
  const [asking, setAsking] = useState(false)
  const { error, setError, saving, save } = useSave()
  const removeButton = useRef(null)
  const id = useId()
  const helpId = `${id}-help`
  const path = `/chores/${chore.id}/options/${option.id}`

  const kinds = option.parentId
    ? shownChore.options.filter((other) => !other.parentId && other.isActive)
    : []
  const kind = kinds.find((other) => other.id === parentId)
  const hasNames = shownChore.options.some(
    (other) => other.parentId === option.id && other.isActive,
  )
  const followed = kind ? kind.points : shownChore.basePoints
  // "Other" takes the dishes that no word places, so it stays.
  const canRemove = option.kindKey !== OTHER_KIND
  // A fixed list keeps at least one name.
  const isLast = !canFollow && shownChore.options.filter((other) => other.isActive).length === 1
  // An empty field follows the kind or the chore.
  const usedPoints = points.trim() === '' && canFollow ? String(followed) : points.trim()

  // Gone already needs no change: then the API's text says that.
  async function send(request, text, failText) {
    let done = text
    const saved = await save(async () => {
      try {
        await request()
      } catch (failed) {
        if (failed.status !== 404) {
          onListChanged()
          throw failed
        }
        done = failed.message
      }
    }, failText)
    if (saved) {
      onDone(done)
    }
  }

  function check() {
    const others = shownChore.options.filter((other) => other.id !== option.id)
    return checkOption(label, usedPoints) ?? checkLabelIsFree(label, others)
  }

  function handleSave() {
    const fields = fieldsOf(label, parentId, points.trim())
    const isMoved = parentId !== option.parentId
    const changes = changedFields(fieldsOf(option.label, option.parentId, startPoints), fields)
    if (Object.keys(changes).length === 0) {
      onClose()
      return
    }
    // The form shows the points of the new kind. Without them, the API keeps the old ones.
    if (isMoved) {
      changes.points = fields.points
    }
    send(
      () => apiRequest(path, { method: 'PATCH', body: changes }),
      isMoved ? `Moved ${fields.label} to ${kind.label}.` : `Saved ${fields.label}.`,
      `Could not save ${option.label}.`,
    )
  }

  function handleRemove() {
    return send(
      () => apiRequest(path, { method: 'DELETE' }),
      `Removed ${option.label}.`,
      `Could not remove ${option.label}.`,
    )
  }

  // The question goes away: the focus goes back to the button that opened it.
  function cancelRemove() {
    flushSync(() => {
      setAsking(false)
      setError(null)
    })
    removeButton.current.focus()
  }

  if (asking) {
    return (
      <Sheet title={option.label} onClose={onClose}>
        <ConfirmStep confirmLabel="Remove" danger onConfirm={handleRemove} onCancel={cancelRemove}>
          Remove it from the list? {hasNames && 'The names under it go to Other. '}
          {showPoints ? 'Past logs keep their points.' : 'Past logs keep their name.'}
        </ConfirmStep>
        <ErrorMessage text={error?.text} className="mt-2" />
      </Sheet>
    )
  }

  return (
    <Sheet title={option.label} onClose={onClose}>
      <Form
        check={check}
        error={error}
        setError={setError}
        onSubmit={handleSave}
        className="mt-3 space-y-4"
      >
        <FormField
          label="Name"
          autoComplete="off"
          maxLength={MAX_OPTION_LABEL}
          field="label"
          error={error}
          value={label}
          onChange={(event) => setLabel(event.target.value)}
        />
        {kinds.length > 0 && (
          <div>
            <label htmlFor={`${id}-kind`} className="block font-bold">
              Kind
            </label>
            <select
              id={`${id}-kind`}
              value={parentId}
              onChange={(event) => setParentId(Number(event.target.value))}
              className="field-input mt-1"
            >
              {kinds.map((other) => (
                <option key={other.id} value={other.id}>
                  {other.label}
                </option>
              ))}
            </select>
          </div>
        )}
        {showPoints && (
          <div>
            <FormField
              label="Points"
              // Not a number field: there, "1,5" turns into 15 without a word.
              inputMode="numeric"
              placeholder={canFollow ? String(followed) : undefined}
              describedBy={helpId}
              field="points"
              error={error}
              value={points}
              onChange={(event) => setPoints(event.target.value)}
            />
            <p id={helpId} className="mt-1 text-muted">
              {canFollow && `Empty: the same as ${kind ? kind.label : 'the chore'}. `}A change also
              changes past logs.
            </p>
            <output className="mt-3 block font-bold">
              {nameTotalText(shownChore, usedPoints, home)}
            </output>
          </div>
        )}
        <ErrorMessage text={error?.field ? null : error?.text} />
        <div className="flex items-center gap-3">
          <button type="submit" aria-disabled={saving} className="button-primary">
            {saving ? 'Saving…' : 'Save'}
          </button>
          {canRemove && (
            <button
              ref={removeButton}
              type="button"
              onClick={() => setAsking(true)}
              aria-label={`Remove ${option.label}`}
              title={isLast ? 'The list needs at least one.' : 'Remove'}
              disabled={isLast}
              className="button-icon size-12 border-danger text-danger"
            >
              <TrashIcon />
            </button>
          )}
        </div>
      </Form>
    </Sheet>
  )
}
