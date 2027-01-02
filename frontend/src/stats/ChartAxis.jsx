// The line under the chart on History: the days of the week, some days of the month, the years, or
// the months of a year, which open with a tap.

import { dateInWords, noonOf } from '../time/time'
import { daysOf } from './chartPeriod'
import { yearLabels } from './chartShape'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const DAYS_OF_MONTH = [1, 8, 15, 22, 29]

export default function ChartAxis({ chart, places, onOpenMonth }) {
  if (chart.period === 'year') {
    return <MonthButtons chart={chart} onOpenMonth={onOpenMonth} />
  }
  let labels
  if (chart.period === 'week') {
    labels = WEEKDAYS.map((text, index) => ({ text, at: places[index] }))
  } else if (chart.period === 'month') {
    labels = DAYS_OF_MONTH.filter((day) => day <= places.length).map((day) => ({
      text: day,
      at: places[day - 1],
    }))
  } else {
    labels = yearLabels(chart.buckets, places)
  }
  return (
    <div aria-hidden="true" className="chart-axis">
      {labels.map(({ text, at }) => (
        <span key={text} style={{ left: `${at}%` }}>
          {text}
        </span>
      ))}
    </div>
  )
}

function MonthButtons({ chart, onOpenMonth }) {
  const year = chart.from.slice(0, 4)
  const firstDays = Array.from({ length: 12 }, (_, month) => {
    return `${year}-${String(month + 1).padStart(2, '0')}-01`
  })
  const start = chart.earlier ? chart.from : firstDayWithSomething(chart)

  return (
    <div role="group" aria-label="Open a month" className="chart-axis chart-months">
      {firstDays.map((first) => {
        const { to } = daysOf('month', first)
        const name = dateInWords(noonOf(first), { month: 'long', timeZone: 'UTC' })
        return (
          <button
            key={first}
            type="button"
            aria-label={name}
            disabled={first > chart.today || to < start}
            onClick={() => onOpenMonth(first)}
            style={{ flexGrow: Number(to.slice(8)) }}
          >
            <span>{name[0]}</span>
          </button>
        )
      })}
    </div>
  )
}

// In the first year of a household, the months before it have nothing to open.
function firstDayWithSomething({ buckets, people, from }) {
  const first = buckets.find((_, index) =>
    people.some((person) => person.times[index] > 0 || person.daysOff[index] > 0),
  )
  return first?.from ?? from
}
