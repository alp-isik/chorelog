// The period buttons (usePeriod in period.js): a row of choices from big to
// small, the last one a calendar button. Dates opens two date fields. The
// line under them says what is wrong with the days, and is always on the
// page, so a screen reader reads each new message.

import { useId } from 'react'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import { CalendarIcon } from '../components/icons'
import { EARLIEST_DAY, LATEST_DAY } from './period'

// state: the object usePeriod returns. legend: what the choice is for, for
// screen readers ("Show points for").
export default function PeriodPicker({ state, legend }) {
  const { choices, period, setPeriod, typedRange, updateRange, rangeError } = state
  const name = useId()
  const errorId = useId()
  const fieldErrorId = rangeError ? errorId : undefined

  return (
    <>
      <fieldset className="mt-4">
        <legend className="sr-only">{legend}</legend>
        {/* One row, also on a 320 px phone: the words share the room, the
            calendar keeps its own size. */}
        <div className="flex gap-1.5">
          {choices.map((item) => {
            const isDates = item.value === 'range'
            return (
              <label
                key={item.value}
                title={isDates ? item.label : undefined}
                className={
                  isDates
                    ? 'choice grid flex-none place-items-center px-2.5'
                    : 'choice flex-1 px-1 text-center'
                }
              >
                <input
                  type="radio"
                  name={name}
                  value={item.value}
                  checked={period === item.value}
                  onChange={() => setPeriod(item.value)}
                  className="sr-only"
                />
                {isDates ? (
                  <>
                    <CalendarIcon />
                    <span className="sr-only">{item.label}</span>
                  </>
                ) : (
                  item.label
                )}
              </label>
            )
          })}
        </div>
      </fieldset>

      {period === 'range' && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <FormField
            label="First day"
            type="date"
            min={EARLIEST_DAY}
            max={LATEST_DAY}
            errorId={fieldErrorId}
            value={typedRange.from}
            onChange={(event) => updateRange('from', event.target.value)}
          />
          <FormField
            label="Last day"
            type="date"
            min={EARLIEST_DAY}
            max={LATEST_DAY}
            errorId={fieldErrorId}
            value={typedRange.to}
            onChange={(event) => updateRange('to', event.target.value)}
          />
        </div>
      )}
      <ErrorMessage id={errorId} text={rangeError} className="mt-2" />
    </>
  )
}
