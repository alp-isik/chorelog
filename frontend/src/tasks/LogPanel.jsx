// The form to log a chore with more than one tap: pick an option, the
// amount, a note, and "now" or an earlier time.

import { useId, useState } from 'react'
import { apiRequest } from '../api'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import { pointsFor } from './points'
import { toLocalInputValue } from './time'

// The most times one log can count, like the API. More: log it again.
const MAX_QUANTITY = 10

export default function LogPanel({ task, onLogged }) {
  const activeOptions = task.options.filter((option) => option.isActive)
  const [optionId, setOptionId] = useState(activeOptions.length === 1 ? activeOptions[0].id : null)
  const [quantity, setQuantity] = useState(1)
  const [note, setNote] = useState('')
  const [when, setWhen] = useState('now')
  const [earlierTime, setEarlierTime] = useState('')
  // The latest time the picker allows: the moment "Earlier" was picked.
  const [latestTime, setLatestTime] = useState('')
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const id = useId()
  const errorId = `${id}-error`

  const option = activeOptions.find((activeOption) => activeOption.id === optionId)
  const canShowPoints = !task.hasOptions || option
  const quantityIsValid = Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_QUANTITY
  const canLower = quantityIsValid && quantity > 1
  const canRaise = !Number.isInteger(quantity) || quantity < MAX_QUANTITY
  const quantityFailed = error?.field === 'quantity'

  let submitLabel = 'Log it'
  if (sending) {
    submitLabel = 'Logging…'
  } else if (canShowPoints && quantityIsValid) {
    submitLabel = `Log it, +${pointsFor(task, option, quantity)} pts`
  }

  // The first problem as { text, field }, or null.
  function checkInput() {
    if (task.hasOptions && !option) {
      return { text: 'Pick which one you did.' }
    }
    if (!quantityIsValid) {
      return {
        field: 'quantity',
        text: `The amount must be a whole number from 1 to ${MAX_QUANTITY}. For more, log it again.`,
      }
    }
    if (task.requiresComment && !note.trim()) {
      return { field: 'note', text: 'This chore needs a note.' }
    }
    if (when === 'earlier') {
      const earlier = new Date(earlierTime)
      if (!earlierTime || isNaN(earlier)) {
        return { field: 'time', text: 'Pick when you did it.' }
      }
      if (earlier > new Date()) {
        return { field: 'time', text: 'Pick a time that is not in the future.' }
      }
    }
    return null
  }

  function lowerQuantity() {
    if (!canLower) {
      return
    }
    setQuantity((count) => count - 1)
  }

  function raiseQuantity() {
    if (!canRaise) {
      return
    }
    setQuantity((count) => (Number.isInteger(count) ? count + 1 : 1))
  }

  function pickEarlier() {
    const now = toLocalInputValue(new Date())
    setWhen('earlier')
    setLatestTime(now)
    if (!earlierTime) {
      setEarlierTime(now)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) {
      return
    }
    const problem = checkInput()
    if (problem) {
      setError(problem)
      return
    }

    // Leave completedAt out for "now": a phone clock that runs ahead would
    // send a time in the future, and the API refuses that.
    const body = { quantity }
    if (option) {
      body.selectedOptionId = option.id
    }
    if (note.trim()) {
      body.comment = note.trim()
    }
    if (when === 'earlier') {
      body.completedAt = new Date(earlierTime).toISOString()
    }

    setError(null)
    setSending(true)
    try {
      const data = await apiRequest(`/tasks/${task.id}/complete`, { method: 'POST', body })
      onLogged(data.completion)
    } catch (logError) {
      setError({ text: logError.message })
      setSending(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 space-y-5 rounded-lg border-2 border-ink bg-paper p-4"
    >
      {task.hasOptions && (
        <fieldset>
          <legend className="font-bold">Which one?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {activeOptions.map((activeOption) => (
              <label key={activeOption.id} className="choice max-w-full break-words">
                <input
                  type="radio"
                  name={`${id}-option`}
                  className="sr-only"
                  checked={optionId === activeOption.id}
                  onChange={() => setOptionId(activeOption.id)}
                />
                {activeOption.label}{' '}
                <span className="font-normal">{pointsFor(task, activeOption)} pts</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div>
        <label htmlFor={`${id}-quantity`} className="font-bold">
          How many
        </label>
        <div className="mt-2 flex items-center gap-2">
          {/* aria-disabled, not disabled: at 1 or 10 the button keeps the focus. */}
          <button
            type="button"
            className="button-outline size-11 px-0"
            aria-label="One less"
            aria-disabled={!canLower}
            onClick={lowerQuantity}
          >
            −
          </button>
          <input
            id={`${id}-quantity`}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_QUANTITY}
            step={1}
            required
            aria-invalid={quantityFailed}
            aria-describedby={quantityFailed ? errorId : undefined}
            value={Number.isNaN(quantity) ? '' : quantity}
            onChange={(event) => setQuantity(event.target.valueAsNumber)}
            className="field-input w-20 text-center"
          />
          <button
            type="button"
            className="button-outline size-11 px-0"
            aria-label="One more"
            aria-disabled={!canRaise}
            onClick={raiseQuantity}
          >
            +
          </button>
        </div>
      </div>

      <FormField
        label={task.requiresComment ? 'Note' : 'Note (optional)'}
        maxLength={500}
        errorId={error?.field === 'note' ? errorId : undefined}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />

      <fieldset>
        <legend className="font-bold">When</legend>
        <div className="mt-2 flex gap-2">
          <label className="choice">
            <input
              type="radio"
              name={`${id}-when`}
              className="sr-only"
              checked={when === 'now'}
              onChange={() => setWhen('now')}
            />
            Now
          </label>
          <label className="choice">
            <input
              type="radio"
              name={`${id}-when`}
              className="sr-only"
              checked={when === 'earlier'}
              onChange={pickEarlier}
            />
            Earlier
          </label>
        </div>
        {when === 'earlier' && (
          <div className="mt-3">
            <FormField
              label="Date and time"
              type="datetime-local"
              min="2000-01-01T00:00"
              max={latestTime}
              errorId={error?.field === 'time' ? errorId : undefined}
              value={earlierTime}
              onChange={(event) => setEarlierTime(event.target.value)}
            />
          </div>
        )}
      </fieldset>

      <ErrorMessage id={errorId} text={error?.text} />

      <button type="submit" aria-disabled={sending} className="button-primary">
        {submitLabel}
      </button>
    </form>
  )
}
