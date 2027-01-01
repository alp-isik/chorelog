// The heading of the chart on History: which days it shows, with an arrow for the ones before and
// one for the ones after. A tap on the words opens the list of periods.

import { BackIcon, ForwardIcon } from '../components/icons'
import StepButton from '../components/StepButton'
import WordSelect from '../components/WordSelect'
import { dayBefore, daysBefore } from '../time/time'
import { CHART_CHOICES, spanTitle } from './chartSpan'

const PAST = 'past'

function choiceOf(span) {
  if (span.isNow) {
    return span.kind
  }
  return span.justEnded ?? PAST
}

// span: from useChartSpan. hasEarlier: there is something before these days.
export default function ChartPeriod({ span, todayKey, hasEarlier }) {
  const title = spanTitle(span, todayKey)
  const value = choiceOf(span)
  // Days of before are in the list too, so "This month" is always a new pick.
  const choices = value === PAST ? [[PAST, title], ...CHART_CHOICES] : CHART_CHOICES

  return (
    <div className="mt-1 mb-1 flex items-center justify-between gap-2">
      <WordSelect
        label="Show history for"
        choices={choices}
        value={value}
        onPick={(picked) => picked !== PAST && span.pick(picked)}
        className="chart-title font-marker text-[min(1.625rem,11vw)]/8"
      >
        {title}
      </WordSelect>
      <span
        className={`chart-steps -mr-[10px] flex shrink-0 ${span.kind === 'all' ? 'invisible' : ''}`}
      >
        <StepButton
          label={`One ${span.kind} back`}
          off={!hasEarlier}
          onStep={() => span.pick(span.kind, dayBefore(span.from))}
        >
          <BackIcon />
        </StepButton>
        <StepButton
          label={`One ${span.kind} on`}
          off={span.isNow}
          onStep={() => span.pick(span.kind, daysBefore(span.to, -1))}
        >
          <ForwardIcon />
        </StepButton>
      </span>
    </div>
  )
}
