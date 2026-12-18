// Admin: the list to pick from of a chore, in the edit sheet. Each change
// saves at once, then the page loads the chores again. Remove asks first,
// then archives an option that was logged (its logs keep their points) and
// deletes one that never was. The sheet stays open for the next change, so
// it draws its own message at the top.

import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { apiRequest } from '../api'
import ConfirmStep from '../components/ConfirmStep'
import ErrorMessage from '../components/ErrorMessage'
import Toast from '../components/Toast'
import { useStatusText } from '../useStatusText'
import { MAX_OPTION_LABEL, MAX_POINTS, checkLabelIsFree, checkOption } from './choreInput'

export default function OptionsEditor({ task, onChanged }) {
  const message = useStatusText()
  const [error, setError] = useState(null)
  const heading = useRef(null)
  const activeOptions = task.options.filter((option) => option.isActive)
  const archivedOptions = task.options.filter((option) => !option.isActive)
  const optionsPath = `/tasks/${task.id}/options`

  // Runs one API call, then says what happened and loads the chore again.
  async function save(request, text) {
    setError(null)
    try {
      await request()
      message.showBriefly(text)
      onChanged()
      return true
    } catch (saveError) {
      setError(saveError.message)
      return false
    }
  }

  // A change can build the row again or take it away, with the button that
  // had the focus: after a change that worked, the focus moves to the heading.
  async function saveRow(request, text) {
    if (await save(request, text)) {
      heading.current.focus()
    }
  }

  return (
    <section className="mt-10">
      <h3 ref={heading} tabIndex={-1} className="font-marker text-2xl font-bold">
        The list
      </h3>
      <p className="text-muted">People pick one when they log. Each change here saves at once.</p>

      <ul className="mt-4 space-y-4">
        {activeOptions.map((option) => (
          <OptionRow
            // A new key after a save, so the fields show the saved values.
            key={`${option.id}-${option.label}-${option.points}`}
            option={option}
            otherOptions={task.options.filter((other) => other.id !== option.id)}
            // A chore where members add options may have none.
            isLast={activeOptions.length === 1 && !task.membersAddOptions}
            onSave={(fields) =>
              saveRow(
                () => apiRequest(`${optionsPath}/${option.id}`, { method: 'PATCH', body: fields }),
                `Saved ${fields.label}.`,
              )
            }
            onRemove={() =>
              saveRow(
                () => apiRequest(`${optionsPath}/${option.id}`, { method: 'DELETE' }),
                `Removed ${option.label}.`,
              )
            }
          />
        ))}
      </ul>

      <AddOptionForm
        options={task.options}
        onAdd={(fields) =>
          save(
            () => apiRequest(optionsPath, { method: 'POST', body: fields }),
            `Added ${fields.label}.`,
          )
        }
      />

      <ErrorMessage text={error} className="mt-4" />

      {archivedOptions.length > 0 && (
        <>
          <h4 className="mt-8 font-marker text-xl font-bold">Archived</h4>
          <ul className="mt-2 divide-y-2 divide-ink/15">
            {archivedOptions.map((option) => (
              <li key={option.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1 break-words">
                  {option.label} <span className="text-muted">{option.points} pts</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    saveRow(
                      () =>
                        apiRequest(`${optionsPath}/${option.id}`, {
                          method: 'PATCH',
                          body: { isActive: true },
                        }),
                      `Brought back ${option.label}.`,
                    )
                  }
                  aria-label={`Bring back ${option.label}`}
                  className="button-outline"
                >
                  Bring back
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <Toast text={message.text} />
    </section>
  )
}

function OptionRow({ option, otherOptions, isLast, onSave, onRemove }) {
  const [label, setLabel] = useState(option.label)
  const [points, setPoints] = useState(String(option.points))
  const [error, setError] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const removeButton = useRef(null)
  const errorId = useId()
  const labelFailed = error?.field === 'label'
  const pointsFailed = error?.field === 'points'
  const changed = label !== option.label || points !== String(option.points)

  function handleSave(event) {
    event.preventDefault()
    const problem = checkOption(label, points) ?? checkLabelIsFree(label, otherOptions)
    if (problem) {
      setError(problem)
      return
    }
    setError(null)
    onSave({ label: label.trim(), points: Number(points) })
  }

  // The confirm step goes away: the focus goes back to the button that opened it.
  function cancelRemove() {
    flushSync(() => setConfirming(false))
    removeButton.current.focus()
  }

  if (confirming) {
    return (
      <li>
        <ConfirmStep confirmLabel="Remove" danger onConfirm={onRemove} onCancel={cancelRemove}>
          Remove <span className="font-bold">{option.label}</span>? Its past logs keep their points.
        </ConfirmStep>
      </li>
    )
  }

  return (
    <li>
      <form onSubmit={handleSave} className="flex items-end gap-2">
        <label className="min-w-0 flex-1">
          <span className="block text-sm font-bold">Name</span>
          <input
            required
            maxLength={MAX_OPTION_LABEL}
            aria-label={`Name of ${option.label}`}
            aria-invalid={labelFailed}
            aria-describedby={labelFailed ? errorId : undefined}
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            className="field-input mt-1"
          />
        </label>
        <label className="w-20">
          <span className="block text-sm font-bold">Points</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_POINTS}
            step={1}
            required
            aria-label={`Points of ${option.label}`}
            aria-invalid={pointsFailed}
            aria-describedby={pointsFailed ? errorId : undefined}
            value={points}
            onChange={(event) => setPoints(event.target.value)}
            className="field-input mt-1"
          />
        </label>
        {changed ? (
          <button type="submit" aria-label={`Save ${option.label}`} className="button-outline h-11">
            Save
          </button>
        ) : (
          <button
            ref={removeButton}
            type="button"
            onClick={() => setConfirming(true)}
            disabled={isLast}
            aria-label={`Remove ${option.label}`}
            title={isLast ? 'The list needs at least one.' : undefined}
            className="button-danger h-11"
          >
            Remove
          </button>
        )}
      </form>
      <ErrorMessage id={errorId} text={error?.text} className="mt-1" />
    </li>
  )
}

function AddOptionForm({ options, onAdd }) {
  const [label, setLabel] = useState('')
  const [points, setPoints] = useState('')
  const [error, setError] = useState(null)
  const errorId = useId()
  const labelFailed = error?.field === 'label'
  const pointsFailed = error?.field === 'points'

  async function handleAdd(event) {
    event.preventDefault()
    const problem = checkOption(label, points) ?? checkLabelIsFree(label, options)
    if (problem) {
      setError(problem)
      return
    }
    setError(null)
    const added = await onAdd({ label: label.trim(), points: Number(points) })
    if (added) {
      setLabel('')
      setPoints('')
    }
  }

  return (
    <form onSubmit={handleAdd} className="mt-6">
      <div className="flex items-end gap-2">
        <label className="min-w-0 flex-1">
          <span className="block text-sm font-bold">New name</span>
          <input
            required
            maxLength={MAX_OPTION_LABEL}
            aria-invalid={labelFailed}
            aria-describedby={labelFailed ? errorId : undefined}
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            className="field-input mt-1"
          />
        </label>
        <label className="w-20">
          <span className="block text-sm font-bold">New points</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_POINTS}
            step={1}
            required
            aria-invalid={pointsFailed}
            aria-describedby={pointsFailed ? errorId : undefined}
            value={points}
            onChange={(event) => setPoints(event.target.value)}
            className="field-input mt-1"
          />
        </label>
        <button type="submit" className="button-outline h-11">
          Add
        </button>
      </div>
      <ErrorMessage id={errorId} text={error?.text} className="mt-1" />
    </form>
  )
}
