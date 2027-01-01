// The first and the last day of a range of days, when that is the picked
// period, with a cross that closes them. The line under them says what is
// wrong with the days, and is always on the page, so a screen reader reads
// each new message. It waits until the person leaves both fields: a date on
// its way (the year 0202) is no mistake.

import { useId, useState } from 'react'
import FormField from '../components/FormField'
import { CloseIcon } from '../components/icons'
import ErrorMessage from '../messages/ErrorMessage'
import { EARLIEST_DAY, LATEST_DAY } from './period'

// state: the object usePeriod returns.
export default function RangeFields({ state }) {
  const { period, periodSelect, closeRange, typedRange, updateRange, rangeError } = state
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

  // The cross goes away with the fields: the focus goes to the list of periods.
  function closeDates() {
    closeRange()
    periodSelect.current.focus()
  }

  return (
    <>
      {period === 'range' && (
        // Side by side, or one under the other when large text leaves no room for a date. On a
        // small phone the fields have less padding, so the year keeps off the calendar icon.
        <div
          onBlur={handleBlur}
          className="relative mt-part mb-near grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3 max-[359px]:gap-2 max-[359px]:[&_input]:px-[8px]"
        >
          {/* On the line of the labels, at the right end: the icon lines up with the edge of the
              page, and its 44 px end where the field starts. z-1: over the label. */}
          <button
            type="button"
            onClick={closeDates}
            aria-label="Close dates"
            title="Close dates"
            className="button-icon button-icon-quiet absolute -top-[16px] -right-[12px] z-1 pt-[12px]"
          >
            <CloseIcon />
          </button>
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
