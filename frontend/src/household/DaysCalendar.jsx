// A month of days to tap: first the first day, then the last one. The arrows go to other months. It
// has the height of the longest month, so nothing under it moves. A first tap on a day that is off
// already picks its saved days, to change them: new ones can't share a day with them.

import { useState } from 'react'
import { BackIcon, ForwardIcon } from '../components/icons'
import StepButton from '../components/StepButton'
import { daysOf } from '../stats/chartPeriod'
import { dateInWords, dayBefore, dayName, daysBefore, noonOf, yearIfOther } from '../time/time'
import './days-calendar.css'

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const FIRST_MONTH = '2000-01-01'
// The API takes days up to a year ahead.
const DAYS_AHEAD = 365

// days: { from, to }, the picked ones, or null. marked: [{ id, from, to }], the days that are off
// already. onPick gets the new { from, to }, with the id of the saved days that a tap picked.
export default function DaysCalendar({ days, marked, todayKey, onPick }) {
  const [month, setMonth] = useState(() => daysOf('month', days?.from ?? todayKey))
  // The first day that was tapped. The next tap ends the days, and then it is null again.
  const [firstTap, setFirstTap] = useState(null)
  const lastDay = daysBefore(todayKey, -DAYS_AHEAD)
  const emptyDays = (noonOf(month.from).getUTCDay() + 6) % 7
  const all = Array.from({ length: Number(month.to.slice(8)) }, (_, index) =>
    daysBefore(month.from, -index),
  )

  function markedOn(day) {
    return marked.find(({ from, to }) => day >= from && day <= to)
  }

  function pickDay(day) {
    if (firstTap) {
      const [from, to] = [firstTap, day].sort()
      onPick({ from, to })
      setFirstTap(null)
      return
    }
    const { id, from, to } = markedOn(day) ?? { from: day, to: day }
    onPick(id ? { id, from, to } : { from, to })
    setFirstTap(day)
  }

  return (
    <div role="group" aria-label="Days off">
      <div className="mx-[-10px] flex items-center justify-between">
        <StepButton
          label="The month before"
          off={month.from <= FIRST_MONTH}
          onStep={() => setMonth(daysOf('month', dayBefore(month.from)))}
        >
          <BackIcon />
        </StepButton>
        <b aria-live="polite">
          {dateInWords(noonOf(month.from), {
            month: 'long',
            year: yearIfOther(month.from, todayKey),
            timeZone: 'UTC',
          })}
        </b>
        <StepButton
          label="The month after"
          off={month.to >= lastDay}
          onStep={() => setMonth(daysOf('month', daysBefore(month.to, -1)))}
        >
          <ForwardIcon />
        </StepButton>
      </div>
      <div aria-hidden="true" className="calendar-week text-muted">
        {WEEKDAYS.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div className="calendar-week calendar-days">
        {all.map((day, index) => {
          const isIn = days !== null && day >= days.from && day <= days.to
          const isEnd = day === days?.from || day === days?.to
          const isMarked = markedOn(day) !== undefined
          return (
            <button
              key={day}
              type="button"
              aria-label={`${dayName(day, todayKey)}${isMarked ? ', off' : ''}`}
              aria-pressed={isIn}
              aria-current={day === todayKey ? 'date' : undefined}
              disabled={day > lastDay}
              data-end={isEnd || undefined}
              data-marked={isMarked || undefined}
              onClick={() => pickDay(day)}
              className="calendar-day"
              style={index === 0 ? { gridColumnStart: emptyDays + 1 } : undefined}
            >
              {index + 1}
            </button>
          )
        })}
      </div>
    </div>
  )
}
