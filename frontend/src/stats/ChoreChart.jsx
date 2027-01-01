// The chart on History: a row for each person, with a thin line for each day of a week or a month,
// each week of a year, or each month of all time. A day off with nothing done has a dot in its
// place. A tap on a person shows only their logs, a tap on a month of the year opens it.

import ChartAxis from './ChartAxis'
import ChartPerson from './ChartPerson'
import { hasDot, placesOf } from './chartShape'
import './chart.css'

// chart: the answer of /stats/chart. picked: the id of the person whose logs show, or null.
// onOpenMonth gets the first day of the month.
export default function ChoreChart({ chart, members, userId, picked, onPick, onOpenMonth }) {
  const places = placesOf(chart.buckets)
  // Who was there from the start did not join later.
  const joinDays = chart.people.map((person) => person.joinedOn).filter(Boolean)
  const firstDay = joinDays.sort()[0]
  const hasDots = chart.people.some((person) =>
    chart.buckets.some((bucket, index) => hasDot(person, bucket, index)),
  )

  return (
    <div className={`chart-${chart.period}`} style={{ '--bars': chart.buckets.length }}>
      <ul aria-label="Chores of everyone">
        {chart.people.map((person) => (
          <ChartPerson
            key={person.id}
            person={person}
            chart={chart}
            places={places}
            members={members}
            isMe={person.id === userId}
            isPicked={person.id === picked}
            cameLater={person.joinedOn !== null && person.joinedOn > firstDay}
            onPick={members.length > 1 && person.isMember ? onPick : null}
          />
        ))}
      </ul>
      <div className="relative">
        <ChartAxis chart={chart} places={places} onOpenMonth={onOpenMonth} />
        {hasDots && (
          <p className="chart-key text-muted">
            <i aria-hidden="true" />
            Off
          </p>
        )}
      </div>
    </div>
  )
}
