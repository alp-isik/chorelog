// Admin: the form to add a chore, in the sheet on Chores. Fixed points, or
// "pick one" with options. The API can't change that later, and it saves
// the chore and its options at once.

import { useId, useRef, useState } from 'react'
import { apiRequest } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import ChoreFields from './ChoreFields'
import {
  MAX_OPTION_LABEL,
  MAX_POINTS,
  checkChore,
  checkOptions,
  choreBody,
  emptyChoreValues,
} from './choreInput'

let nextOptionKey = 1

function newOptionRow() {
  return { key: nextOptionKey++, label: '', points: '' }
}

// categoryId: the category picked at the start, as text ('' for none).
// onAdded gets the new chore.
export default function NewChoreForm({ categories, categoryId, onAdded }) {
  const [values, setValues] = useState({ ...emptyChoreValues, categoryId })
  const [kind, setKind] = useState('fixed')
  const [options, setOptions] = useState(() => [newOptionRow(), newOptionRow()])
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const errorId = useId()
  const addOptionButton = useRef(null)
  const hasOptions = kind === 'pick'

  function changeValue(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  function changeOption(key, field, value) {
    setOptions((current) =>
      current.map((option) => (option.key === key ? { ...option, [field]: value } : option)),
    )
  }

  // The row and its button go away: the focus moves to "Add an option". An
  // error points at a row by its place, so it goes too.
  function removeOption(key) {
    setOptions((current) => current.filter((option) => option.key !== key))
    setError(null)
    addOptionButton.current.focus()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) {
      return
    }
    let problem = checkChore(values, hasOptions)
    if (!problem && hasOptions) {
      problem = checkOptions(options, values.membersAddOptions)
    }
    if (problem) {
      setError(problem)
      return
    }

    const body = { ...choreBody(values, hasOptions), hasOptions }
    if (hasOptions) {
      body.options = options.map((option) => ({
        label: option.label.trim(),
        points: Number(option.points),
      }))
    }

    setError(null)
    setSending(true)
    try {
      const data = await apiRequest('/tasks', { method: 'POST', body })
      onAdded(data.task)
    } catch (createError) {
      setError({ text: createError.message })
      setSending(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-5">
      <fieldset>
        <legend className="font-bold">How points work</legend>
        <p className="text-muted">You can't change this later.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <label className="choice">
            <input
              type="radio"
              name="kind"
              className="sr-only"
              checked={kind === 'fixed'}
              onChange={() => setKind('fixed')}
            />
            Fixed points
          </label>
          <label className="choice">
            <input
              type="radio"
              name="kind"
              className="sr-only"
              checked={kind === 'pick'}
              onChange={() => setKind('pick')}
            />
            Pick one
          </label>
        </div>
      </fieldset>

      <ChoreFields
        values={values}
        onChange={changeValue}
        categories={categories}
        hasOptions={hasOptions}
        errorField={error?.field}
        errorId={errorId}
      />

      {hasOptions && (
        <fieldset>
          <legend className="font-bold">Options</legend>
          <p className="text-muted">People pick one of these when they log the chore.</p>
          <ul className="mt-2 space-y-3">
            {options.map((option, index) => {
              const failedField = error?.optionIndex === index ? error.field : null
              const labelFailed = failedField === 'label'
              const pointsFailed = failedField === 'points'
              return (
                <li key={option.key} className="flex items-end gap-2">
                  <label className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">Option {index + 1}</span>
                    <input
                      required
                      maxLength={MAX_OPTION_LABEL}
                      aria-invalid={labelFailed}
                      aria-describedby={labelFailed ? errorId : undefined}
                      value={option.label}
                      onChange={(event) => changeOption(option.key, 'label', event.target.value)}
                      className="field-input mt-1"
                    />
                  </label>
                  <label className="w-24">
                    <span className="block text-sm font-bold">Points</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={MAX_POINTS}
                      step={1}
                      required
                      aria-invalid={pointsFailed}
                      aria-describedby={pointsFailed ? errorId : undefined}
                      value={option.points}
                      onChange={(event) => changeOption(option.key, 'points', event.target.value)}
                      className="field-input mt-1"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => removeOption(option.key)}
                    // Only a chore where members add options may start with none.
                    disabled={options.length === 1 && !values.membersAddOptions}
                    aria-label={`Remove option ${index + 1}`}
                    className="button-outline size-11 px-0 text-xl leading-none"
                  >
                    ×
                  </button>
                </li>
              )
            })}
          </ul>
          <button
            ref={addOptionButton}
            type="button"
            onClick={() => setOptions((current) => [...current, newOptionRow()])}
            className="button-outline mt-3"
          >
            Add an option
          </button>
        </fieldset>
      )}

      <ErrorMessage id={errorId} text={error?.text} />
      <button type="submit" aria-disabled={sending} className="button-primary">
        {sending ? 'Adding…' : 'Add chore'}
      </button>
    </form>
  )
}
