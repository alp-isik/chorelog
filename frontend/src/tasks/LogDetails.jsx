// The fields for the parts of a log that one tap leaves at their defaults:
// how many, a note, and today or an earlier day. LogFormSheet (a chore with
// no options) and LogSheet (a chore with options) both use them, with the
// values from useLogDetails (logInput.js).

import { useId } from 'react'
import FormField from '../components/FormField'
import { MinusIcon, PlusIcon } from '../components/icons'
import { MAX_QUANTITY } from './logInput'
import { dayBefore, today } from './time'

// errorField: 'note' or 'day' when that field has the problem that the
// error line with errorId shows. timeZone: the household's.
export default function LogDetails({ task, timeZone, details, onChange, errorField, errorId }) {
  const id = useId()
  const todayKey = today(timeZone)
  const days = [
    { when: 'today', label: 'Today', day: '' },
    { when: 'yesterday', label: 'Yesterday', day: dayBefore(todayKey) },
    { when: 'pick', label: 'Pick a day', day: '' },
  ]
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
            className="button-icon size-11"
            aria-label="One less"
            title="One less"
            aria-disabled={!canLower}
            onClick={lowerQuantity}
          >
            <MinusIcon />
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
            className="button-icon size-11"
            aria-label="One more"
            title="One more"
            aria-disabled={!canRaise}
            onClick={raiseQuantity}
          >
            <PlusIcon />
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
        <div className="mt-2 flex flex-wrap gap-2">
          {days.map(({ when, label, day }) => (
            <label key={when} className="choice">
              <input
                type="radio"
                name={`${id}-when`}
                className="sr-only"
                checked={details.when === when}
                onChange={() => onChange({ when, day })}
              />
              {label}
            </label>
          ))}
        </div>
        {details.when === 'pick' && (
          <div className="mt-3">
            <FormField
              label="Day"
              type="date"
              min="2000-01-01"
              max={todayKey}
              errorId={errorField === 'day' ? errorId : undefined}
              value={details.day}
              onChange={(event) => onChange({ day: event.target.value })}
            />
          </div>
        )}
      </fieldset>
    </div>
  )
}
