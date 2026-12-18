// The first and the last day of a range of days, when that is the picked
// period. The line under them says what is wrong with the days, and is always
// on the page, so a screen reader reads each new message.

import { useId } from 'react'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import { EARLIEST_DAY, LATEST_DAY } from './period'

// state: the object usePeriod returns.
export default function RangeFields({ state }) {
  const { period, typedRange, updateRange, rangeError } = state
  const errorId = useId()
  const fieldErrorId = rangeError ? errorId : undefined

  return (
    <>
      {period === 'range' && (
        // Side by side, or one under the other when large text leaves no room for a date.
        <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3">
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
