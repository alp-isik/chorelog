// The picked period as a heading, on How often and on a chore's page. A tap on
// it opens the list of periods, and "Pick dates" shows two date fields.

import PeriodSelect from './PeriodSelect'
import RangeFields from './RangeFields'

// state: the object usePeriod returns. label: what the choice is for, for
// screen readers ("Show stats for"). children: what stands at the right of it.
export default function PeriodHeading({ state, label, children }) {
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3">
        <PeriodSelect
          label={label}
          choices={state.choices}
          period={state.period}
          onPick={state.setPeriod}
          className="font-marker text-2xl"
        />
        {children}
      </div>
      <RangeFields state={state} />
    </>
  )
}
