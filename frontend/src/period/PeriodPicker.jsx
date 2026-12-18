// The period buttons (usePeriod in period.js): the choices from big to small,
// the last one a calendar button. Dates opens two date fields. The line under
// them says what is wrong with the days, and is always on the page, so a
// screen reader reads each new message.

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
  // Up to 5 choices fit in one row, but not on a 320 px phone. More, or there:
  // 3 in a row, so the calendar never stands alone on a line.
  const size = choices.length > 5 ? 'basis-[30%]' : 'basis-[30%] min-[360px]:basis-auto'

  return (
    <>
      <fieldset className="mt-4">
        <legend className="sr-only">{legend}</legend>
        <div className="flex flex-wrap gap-1.5">
          {choices.map((item) => {
            const isDates = item.value === 'range'
            return (
              <label
                key={item.value}
                title={isDates ? item.label : undefined}
                className={`choice grow px-1 text-center whitespace-nowrap ${size} ${isDates ? 'grid place-items-center' : ''}`}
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
