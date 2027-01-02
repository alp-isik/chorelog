// Admin: the list to pick from in the form of a new chore: one row for each name, with its
// points, and "Add a row".

import { useId, useRef } from 'react'
import { MAX_OPTION_LABEL } from '../api/limits'
import { PlusIcon, TrashIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'
import { useShowsPoints } from '../points/pointsShown'
import { newOptionRow } from './choreInput'

// options: the rows (newOptionRow). onChange gets a function from the old rows to the new ones.
// basePoints: the chore's own points as typed. error: the one of the form, with the optionKey
// of its row when it is about one. children: a field under the list.
export default function NewChoreList({
  options,
  onChange,
  basePoints,
  error,
  onRowRemoved,
  children,
}) {
  const addButton = useRef(null)
  const showPoints = useShowsPoints()

  function changeRow(key, field, value) {
    onChange((current) =>
      current.map((option) => (option.key === key ? { ...option, [field]: value } : option)),
    )
  }

  // The row and its button go away: the focus moves to "Add a row".
  function removeRow(key) {
    onChange((current) => current.filter((option) => option.key !== key))
    onRowRemoved()
    addButton.current.focus()
  }

  return (
    <fieldset className="min-w-0">
      <legend className="font-bold">The list</legend>
      {showPoints && (
        <p className="text-muted">Leave the points empty to use the chore's points.</p>
      )}
      <ul className="mt-2 space-y-3">
        {options.map((option, index) => (
          <ListRow
            key={option.key}
            option={option}
            number={index + 1}
            basePoints={basePoints}
            error={error?.optionKey === option.key ? error : null}
            onChange={(field, value) => changeRow(option.key, field, value)}
            onRemove={() => removeRow(option.key)}
          />
        ))}
      </ul>
      <button
        ref={addButton}
        type="button"
        onClick={() => onChange((current) => [...current, newOptionRow()])}
        className="button-text mt-2 mb-3"
      >
        <PlusIcon />
        Add a row
      </button>
      {children}
    </fieldset>
  )
}

// error: { field, text } when it is about this row, or null. field is 'label' or 'points'.
function ListRow({ option, number, basePoints, error, onChange, onRemove }) {
  const errorId = useId()
  const showPoints = useShowsPoints()
  const labelFailed = error?.field === 'label'
  const pointsFailed = error?.field === 'points'

  return (
    <li className="relative">
      <div className="flex flex-wrap items-end gap-2">
        {/* With large text, the name gets a line of its own. */}
        <label className="min-w-0 flex-1 basis-32">
          <span className="block text-sm font-bold">Name {number}</span>
          <input
            maxLength={MAX_OPTION_LABEL}
            aria-invalid={labelFailed}
            aria-describedby={labelFailed ? errorId : undefined}
            value={option.label}
            onChange={(event) => onChange('label', event.target.value)}
            className="field-input mt-1"
          />
        </label>
        {showPoints && (
          <label className="w-20">
            <span className="block text-sm font-bold">Points {number}</span>
            <input
              inputMode="numeric"
              placeholder={basePoints}
              aria-invalid={pointsFailed}
              aria-describedby={pointsFailed ? errorId : undefined}
              value={option.points}
              onChange={(event) => onChange('points', event.target.value)}
              className="field-input mt-1"
            />
          </label>
        )}
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove row ${number}`}
          title="Remove"
          className="button-icon mb-0.5 border-danger text-danger"
        >
          <TrashIcon />
        </button>
      </div>
      <ErrorMessage id={errorId} text={error?.text} className="mt-1" />
    </li>
  )
}
