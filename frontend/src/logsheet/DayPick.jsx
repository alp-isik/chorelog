// The buttons for the day of a log: Today, Yesterday, or a date. The log sheet and "Which day was it?"
// (logbook/DayForm.jsx) have the same ones.

import { useId } from 'react'
import FormField from '../components/FormField'
import { dayBefore, shortDayName, today } from '../time/time'
import { firstLogDay } from './logInput'

// legend: the question over the buttons. legendRef: to move the focus to it. picked: { when, day } (see
// logInput.js). onPick gets the new one. error: { field, text }, or null. timeZone: the household's.
// lateDay: the earlier day that was used last, or nothing.
export default function DayPick({ legend, legendRef, picked, onPick, error, timeZone, lateDay }) {
  const id = useId()
  const todayKey = today(timeZone)
  const days = [
    { when: 'today', label: 'Today', day: '' },
    { when: 'yesterday', label: 'Yesterday', day: dayBefore(todayKey) },
    { when: 'pick', label: 'Pick a day', day: '' },
    // Last, so the others stay where they always are.
    ...(lateDay ? [{ when: 'late', label: shortDayName(lateDay), day: lateDay }] : []),
  ]

  return (
    <fieldset>
      <legend ref={legendRef} tabIndex={legendRef ? -1 : undefined} className="font-bold">
        {legend}
      </legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {days.map(({ when, label, day }) => (
          <label key={when} className="choice">
            <input
              type="radio"
              name={`${id}-when`}
              className="sr-only"
              checked={picked.when === when}
              onChange={() => onPick({ when, day })}
            />
            {label}
          </label>
        ))}
      </div>
      {picked.when === 'pick' && (
        <div className="mt-3">
          <FormField
            label="Day"
            type="date"
            min={firstLogDay(timeZone)}
            max={todayKey}
            field="day"
            error={error}
            value={picked.day}
            onChange={(event) => onPick({ when: 'pick', day: event.target.value })}
          />
        </div>
      )}
    </fieldset>
  )
}
