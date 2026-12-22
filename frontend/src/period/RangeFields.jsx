// The first and the last day of a range of days, when that is the picked
// period. The line under them says what is wrong with the days, and is always
// on the page, so a screen reader reads each new message. It waits until the person
// leaves both fields: a date on its way (the year 0202) is no mistake.

import { useId, useState } from 'react'
import FormField from '../components/FormField'
import ErrorMessage from '../messages/ErrorMessage'
import { EARLIEST_DAY, LATEST_DAY } from './period'

// state: the object usePeriod returns.
export default function RangeFields({ state }) {
  const { period, typedRange, updateRange, rangeError } = state
  const errorId = useId()
  // What was wrong when the person left the fields. It stays until the days are right.
  const [shownError, setShownError] = useState(null)
  const fieldErrorId = shownError ? errorId : undefined

  if (!rangeError && shownError) {
    setShownError(null)
  }

  function handleBlur(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setShownError(rangeError)
    }
  }

  return (
    <>
      {period === 'range' && (
        // Side by side, or one under the other when large text leaves no room for a date.
        <div
          onBlur={handleBlur}
          className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3"
        >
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
      <ErrorMessage id={errorId} text={shownError} className="mt-2" />
    </>
  )
}
