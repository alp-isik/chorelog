// The fields for the parts of a log that one tap leaves at their defaults: today or an earlier
// day, how many, and a note. The row over them opens them, and says what they hold.

import { useId, useState } from 'react'
import { MAX_NOTE } from '../api/limits'
import { useAuth } from '../auth/useAuth'
import Form from '../components/Form'
import FormField from '../components/FormField'
import { MinusIcon, PlusIcon } from '../components/icons'
import DayPick from './DayPick'
import Fold from './Fold'
import { lateDayOf } from './lateDay'
import { MAX_QUANTITY } from './logInput'
import { DETAILS_NAME, detailsText } from './sheetWords'

// fields: what useLogDetails returns. onChange gets only the values that change. onNoteEnter:
// Enter in the note. timeZone: the household's.
export default function LogDetails({ task, timeZone, fields, onChange, onNoteEnter }) {
  const { details, dayText, open, problem, part, toggle } = fields
  const id = useId()
  const { user } = useAuth()
  // Read when the sheet opens: no button comes while it is open.
  const [lateDay] = useState(() => lateDayOf(user))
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
    <>
      <Fold open={open} onToggle={toggle} controls={`${id}-fields`}>
        {open ? DETAILS_NAME : detailsText(details, dayText)}
      </Fold>
      <div ref={part} id={`${id}-fields`} hidden={!open} className="card mb-3 space-y-5">
        <DayPick
          legend="When"
          picked={details}
          onPick={onChange}
          error={problem}
          timeZone={timeZone}
          lateDay={lateDay}
        />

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
            label={task.requiresComment ? 'Note (needed)' : 'Note'}
            enterKeyHint="done"
            maxLength={MAX_NOTE}
            field="note"
            error={problem}
            value={details.note}
            onChange={(event) => onChange({ note: event.target.value })}
          />
        </Form>
      </div>
    </>
  )
}
