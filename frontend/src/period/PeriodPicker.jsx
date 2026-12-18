// The period buttons of the Household points (usePeriod in period.js): the
// choices from big to small, the last one a calendar button that opens two
// date fields.

import { useId } from 'react'
import { CalendarIcon } from '../components/icons'
import RangeFields from './RangeFields'

// state: the object usePeriod returns. legend: what the choice is for, for
// screen readers ("Show points for").
export default function PeriodPicker({ state, legend }) {
  const { choices, period, setPeriod } = state
  const name = useId()

  return (
    <>
      <fieldset className="mt-4">
        <legend className="sr-only">{legend}</legend>
        {/* All in one row, but not on a 320 px phone: there, 3 in a row, so the
            calendar never stands alone on a line. */}
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(choices).map(([value, label]) => {
            const isDates = value === 'range'
            return (
              <label
                key={value}
                title={isDates ? label : undefined}
                className={`choice grow basis-[30%] px-1 text-center whitespace-nowrap min-[360px]:basis-auto ${isDates ? 'grid place-items-center' : ''}`}
              >
                <input
                  type="radio"
                  name={name}
                  value={value}
                  checked={period === value}
                  onChange={() => setPeriod(value)}
                  className="sr-only"
                />
                {isDates ? (
                  <>
                    <CalendarIcon />
                    <span className="sr-only">{label}</span>
                  </>
                ) : (
                  label
                )}
              </label>
            )
          })}
        </div>
      </fieldset>
      <RangeFields state={state} />
    </>
  )
}
