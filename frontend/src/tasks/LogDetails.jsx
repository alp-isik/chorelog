// The fields for the parts of a log that one tap leaves at their defaults:
// how many, a note, and "now" or an earlier time. LogFormSheet (a chore with
// no options) and LogSheet (a chore with options) both use them, with the
// values from useLogDetails (logInput.js).

import { useId } from 'react'
import FormField from '../components/FormField'
import { MAX_QUANTITY } from './logInput'
import { toLocalInputValue } from './time'

// errorField: 'note' or 'time' when that field has the problem that the
// error line with errorId shows.
export default function LogDetails({ task, details, onChange, errorField, errorId }) {
  const id = useId()
  const canLower = details.quantity > 1
  const canRaise = details.quantity < MAX_QUANTITY

  function lowerQuantity() {
    if (!canLower) {
      return
    }
    onChange({ quantity: details.quantity - 1 })
  }

  function raiseQuantity() {
    if (!canRaise) {
      return
    }
    onChange({ quantity: details.quantity + 1 })
  }

  // The latest time the picker allows: the moment "Earlier" was picked.
  function pickEarlier() {
    const now = toLocalInputValue(new Date())
    onChange({ when: 'earlier', latestTime: now, earlierTime: details.earlierTime || now })
  }

  return (
    <div className="space-y-5">
      <div>
        <p id={`${id}-quantity`} className="font-bold">
          How many
        </p>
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
          {/* Only the buttons change it, so a plain number, read out when it changes. */}
          <output
            aria-labelledby={`${id}-quantity`}
            className="w-12 text-center text-xl font-bold tabular-nums"
          >
            {details.quantity}
          </output>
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
        errorId={errorField === 'note' ? errorId : undefined}
        value={details.note}
        onChange={(event) => onChange({ note: event.target.value })}
      />

      <fieldset>
        <legend className="font-bold">When</legend>
        <div className="mt-2 flex gap-2">
          <label className="choice">
            <input
              type="radio"
              name={`${id}-when`}
              className="sr-only"
              checked={details.when === 'now'}
              onChange={() => onChange({ when: 'now' })}
            />
            Now
          </label>
          <label className="choice">
            <input
              type="radio"
              name={`${id}-when`}
              className="sr-only"
              checked={details.when === 'earlier'}
              onChange={pickEarlier}
            />
            Earlier
          </label>
        </div>
        {details.when === 'earlier' && (
          <div className="mt-3">
            <FormField
              label="Date and time"
              type="datetime-local"
              min="2000-01-01T00:00"
              max={details.latestTime}
              errorId={errorField === 'time' ? errorId : undefined}
              value={details.earlierTime}
              onChange={(event) => onChange({ earlierTime: event.target.value })}
            />
          </div>
        )}
      </fieldset>
    </div>
  )
}
