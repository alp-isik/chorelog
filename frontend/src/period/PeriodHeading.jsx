// The picked period as a heading, on the Points page, How often and a
// chore's page. A tap on it opens the list of periods. "Pick dates" shows two
// date fields, and their cross closes them and goes back to
// the period picked before.

import WordSelect from '../components/WordSelect'
import { PERIODS } from './period'
import RangeFields from './RangeFields'

// state: the object usePeriod returns.
export default function PeriodHeading({ state }) {
  return (
    <div className="mt-near">
      <PeriodSelect state={state} label="Show history for" />
      <RangeFields state={state} />
    </div>
  )
}

// Only the line with the period: on Points, the podium stands beside it. label: what the choice is for,
// for screen readers.
export function PeriodSelect({ state, label }) {
  return (
    // flex: the words are only as wide as they need, and so is the list over them.
    <div className="flex">
      <WordSelect
        label={label}
        choices={Object.entries(PERIODS)}
        value={state.period}
        onPick={state.setPeriod}
        selectRef={state.periodSelect}
        className="font-marker text-[min(1.625rem,11vw)]/8"
      >
        {PERIODS[state.period]}
      </WordSelect>
    </div>
  )
}
