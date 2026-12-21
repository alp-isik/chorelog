// The picked period as a heading, on the Household page, How often and a
// chore's page. A tap on it opens the list of periods. "Pick dates" shows two
// date fields, and a cross at the end of the line closes them and goes back to
// the period picked before.

import { useRef } from 'react'
import { CloseIcon } from '../components/icons'
import { PERIODS } from './period'
import PeriodSelect from './PeriodSelect'
import RangeFields from './RangeFields'

// state: the object usePeriod returns. label: what the choice is for, for
// screen readers ("Show stats for").
export default function PeriodHeading({ state, label }) {
  const select = useRef(null)

  // The cross goes away: the focus goes to the list of periods.
  function closeDates() {
    state.closeRange()
    select.current.focus()
  }

  return (
    <>
      {/* With large text the cross goes onto its own line, at the right. */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3">
        <PeriodSelect
          label={label}
          choices={PERIODS}
          period={state.period}
          onPick={state.setPeriod}
          selectRef={select}
          className="font-marker text-2xl"
        />
        {state.period === 'range' && (
          <button
            type="button"
            onClick={closeDates}
            aria-label="Close dates"
            title="Close dates"
            className="button-icon ml-auto"
          >
            <CloseIcon />
          </button>
        )}
      </div>
      <RangeFields state={state} />
    </>
  )
}
