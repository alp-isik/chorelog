// The heading of the chart on History: which days it shows, with an arrow for the ones before and
// one for the ones after. A tap on the words opens the list of periods.

import { BackIcon, ForwardIcon } from '../components/icons'
import StepButton from '../components/StepButton'
import WordSelect from '../components/WordSelect'
import { dayBefore, daysBefore } from '../time/time'
import { CHART_CHOICES, periodTitle } from './chartPeriod'

const PAST = 'past'

function choiceOf(period) {
  if (period.isNow) {
    return period.kind
  }
  return period.justEnded ?? PAST
}

// period: from useChartPeriod. hasEarlier: there is something before these days.
export default function ChartPeriodHeading({ period, todayKey, hasEarlier }) {
  const title = periodTitle(period, todayKey)
  const value = choiceOf(period)
  // Days of before are in the list too, so "This month" is always a new pick.
  const choices = value === PAST ? [[PAST, title], ...CHART_CHOICES] : CHART_CHOICES

  return (
    <div className="mt-1 mb-1 flex items-center justify-between gap-2">
      <WordSelect
        label="Show history for"
        choices={choices}
        value={value}
        onPick={(picked) => picked !== PAST && period.pick(picked)}
        className="chart-title font-marker text-[min(1.625rem,11vw)]/8"
      >
        {title}
      </WordSelect>
      <span
        className={`chart-steps -mr-[10px] flex shrink-0 ${period.kind === 'all' ? 'invisible' : ''}`}
      >
        <StepButton
          label={`One ${period.kind} back`}
          off={!hasEarlier}
          onStep={() => period.pick(period.kind, dayBefore(period.from))}
        >
          <BackIcon />
        </StepButton>
        <StepButton
          label={`One ${period.kind} on`}
          off={period.isNow}
          onStep={() => period.pick(period.kind, daysBefore(period.to, -1))}
        >
          <ForwardIcon />
        </StepButton>
      </span>
    </div>
  )
}
