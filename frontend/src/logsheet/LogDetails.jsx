// The fields for the parts of a log that one tap leaves at their defaults:
// how many, a note, and today or an earlier day. LogSheet uses them, with the
// values from useLogDetails (logInput.js).

import { useId } from 'react'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { MinusIcon, PlusIcon } from '../components/icons'
import { EARLIEST_DAY } from '../period/period'
import { dayBefore, today } from '../time/time'
import { MAX_QUANTITY } from './logInput'

// problem: what checkDetails found, or null. It shows at its field. onNoteEnter: Enter in the
// note. timeZone: the household's.
export default function LogDetails({ task, timeZone, details, onChange, onNoteEnter, problem }) {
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
            className="button-icon"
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
            className="button-icon"
            aria-label="One more"
            title="One more"
            aria-disabled={!canRaise}
            onClick={raiseQuantity}
          >
            <PlusIcon />
          </button>
        </div>
      </div>

      <Form onSubmit={onNoteEnter}>
        <FormField
          label={task.requiresComment ? 'Note' : 'Note (optional)'}
          enterKeyHint="done"
          maxLength={500}
          field="note"
          error={problem}
          value={details.note}
          onChange={(event) => onChange({ note: event.target.value })}
        />
      </Form>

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
              min={EARLIEST_DAY}
              max={todayKey}
              field="day"
              error={problem}
              value={details.day}
              onChange={(event) => onChange({ day: event.target.value })}
            />
          </div>
        )}
      </fieldset>
    </div>
  )
}
